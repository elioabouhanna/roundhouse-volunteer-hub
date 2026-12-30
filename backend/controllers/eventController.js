"use strict";
const {sequelize, Sequelize, Event, Shift, Volunteer, ShiftAssignment, VolunteerHour} = require("../models");
const matching=require("./matchingController");
const {Op,Transaction} = Sequelize;

function check(ok,message,status=400) {
    if (!ok) throw Object.assign(new Error(message),{publicStatus:status});
}
function id(n) {
    check(["number","string"].includes(typeof n) && /^[1-9]\d*$/.test(String(n)) && +n<=2147483647,"Invalid ID.");
    return +n;
}
function text(value,max) {
    check(typeof value==="string" && value.trim().length<=max,"Invalid text or maximum length exceeded.");
    return value.trim();
}
function eventData({title,description="",location="",event_date,status="upcoming"}) {
    title=text(title,150);
    check(title,"Enter an event title.");
    check(typeof event_date==="string" && /^[1-9]\d{3}-\d\d-\d\d$/.test(event_date) &&
        Number.isFinite(Date.parse(event_date)) && new Date(event_date).toISOString().slice(0,10)===event_date,"Enter a valid date.");
    check(["upcoming","completed","cancelled"].includes(status),"Invalid event status.");
    return {title,description:text(description,5000),location:text(location,150),event_date,status};
}
function shiftData({start_time,end_time,capacity}) {
    const valid=t=>typeof t==="string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    check(valid(start_time)&&valid(end_time)&&end_time>start_time,"End time must be after start time on the same day.");
    check(Number.isSafeInteger(capacity)&&capacity>=1&&capacity<=2147483647,"Capacity must be a positive whole number.");
    return {start_time,end_time,capacity};
}
function endpoint(fn,created=false) {
    return async (req,res)=>{
        res.set("Cache-Control","no-store");
        try {
            const data=await fn(req);
            return res.status(created?201:200).json({success:true,data});
        } catch(err) {
            if(err.publicStatus) return res.status(err.publicStatus).json({success:false,message:err.message});
            if(err.name==="SequelizeUniqueConstraintError")
                return res.status(409).json({success:false,message:"Already assigned to this shift."});
            console.error("Scheduling error",err.name,err.original?.code);
            return res.status(500).json({success:false,message:"Could not process this schedule. Refresh and try again."});
        }
    };
}

exports.list=endpoint(async()=>Event.findAll({
    include:[{model:Shift,as:"shifts",include:[{model:VolunteerHour,as:"hours",separate:true,attributes:["shift_id","volunteer_id","hours"]},{model:require("../models").Skill,as:"targetSkills",attributes:["skill_id","skill_name"],through:{attributes:[]}},{
        model:ShiftAssignment,as:"assignments",attributes:["volunteer_id","assignment_id","absent_at","arrival_ms","departure_ms"],
        include:[{model:Volunteer,as:"volunteer",attributes:["volunteer_id","first_name","last_name","status"]}]
    }]}],
    order:[["event_date","ASC"],["event_id","ASC"],[{model:Shift,as:"shifts"},"start_time","ASC"]]
}));
exports.create=endpoint(req=>Event.create(eventData(req.body||{})),true);

// Serialize changes to a single event. Lock volunteers in ID order so concurrent
// bookings in different events cannot both claim the same person and time.
function mutate(fn,created=false) {
    return endpoint(async req=>{
        const result=await sequelize.transaction({isolationLevel:Transaction.ISOLATION_LEVELS.READ_COMMITTED},async transaction=>{
        const lock={transaction,lock:transaction.LOCK.UPDATE};
        const event=await Event.findByPk(id(req.params.eventId),lock);
        check(event,"Event not found.",404);
        let shift;
        if(req.params.shiftId) {
            shift=await Shift.findOne({...lock,where:{event_id:event.event_id,shift_id:id(req.params.shiftId)}});
            check(shift,"Shift not found for this event.",404);
        }
        return fn({req,event,shift,lock,transaction,body:req.body||{}});
        });
        return typeof result==="function"?result():result;
    },created);
}
async function verifySchedule(ids,lock) {
    if(!ids.length) return;
    const people=await Volunteer.findAll({...lock,where:{volunteer_id:{[Op.in]:ids}},order:[["volunteer_id","ASC"]]});
    check(people.length===ids.length && people.every(v=>v.status==="active"),
        "Only active volunteers can be scheduled. Remove inactive assignments first.",409);
    const conflicts=await sequelize.query(`
        SELECT a.volunteer_id FROM shift_assignments a
        JOIN shifts s ON s.shift_id=a.shift_id JOIN events e ON e.event_id=s.event_id
        JOIN shift_assignments b ON b.volunteer_id=a.volunteer_id AND b.assignment_id>a.assignment_id
        JOIN shifts t ON t.shift_id=b.shift_id JOIN events f ON f.event_id=t.event_id
        WHERE a.volunteer_id IN (:ids) AND e.event_date=f.event_date
          AND e.status <> 'cancelled' AND f.status <> 'cancelled'
          AND s.start_time<t.end_time AND t.start_time<s.end_time LIMIT 1`,
        {replacements:{ids},transaction:lock.transaction,type:Sequelize.QueryTypes.SELECT});
    check(!conflicts.length,"A volunteer already has an overlapping shift. Choose another time or volunteer.",409);
}
async function assigned(where,transaction) {
    return (await ShiftAssignment.findAll({where,transaction,attributes:["volunteer_id"]})).map(a=>a.volunteer_id);
}
// Capture recipients within the transaction. Send only after a successful commit.
function notice(record,event,kind,rows){
    return async()=>{
        const counts={};
        const queue=rows.slice();
        async function worker(){
            while(queue.length){
                const {shift,volunteer}=queue.shift();
                const status=await require("../utils/shiftEmail").deliver(event,shift,volunteer,process.env,null,kind);
                counts[status]=(counts[status]||0)+1;
            }
        }
        await Promise.all(Array.from({length:Math.min(3,queue.length)},worker));
        return {...(record.toJSON?.()||record),mail:counts};
    };
}
async function rosterNotice(record,event,kind,transaction,shift){
    const rows=await ShiftAssignment.findAll({transaction,include:[
        {model:Shift,as:"shift",required:true,where:{event_id:event.event_id,...(shift?{shift_id:shift.shift_id}:{})}},
        {model:Volunteer,as:"volunteer",attributes:["email","first_name"]}
    ]});
    return notice(record,event,kind,rows);
}
exports.edit=mutate(async ({event,body,lock,transaction})=>{
    const changes=eventData(body);
    const cancelled=event.status!=="cancelled"&&changes.status==="cancelled";
    if(event.status==="completed"&&changes.status==="upcoming"){
        const shifts=await event.getShifts({transaction,attributes:["shift_id"]});
        const marked=await ShiftAssignment.findAll({where:{shift_id:shifts.map(s=>s.shift_id),absent_at:{[Op.ne]:null}},limit:1,transaction});
        check(!marked.some(r=>r.absent_at),"Undo confirmed absences before reopening this event.",409);
    }
    const changed=changes.status==="upcoming"&&Object.keys(changes).some(k=>changes[k]!==event[k]);
    const recheck=changes.status!=="cancelled" &&
        (changes.event_date!==event.event_date || event.status==="cancelled" ||
        (event.status==="completed" && changes.status==="upcoming"));
    if(changes.event_date!==event.event_date||changes.status==="cancelled"){
        const shifts=await event.getShifts({transaction,attributes:["shift_id"]});
        if(shifts.length) await protectHours({shift_id:shifts.map(s=>s.shift_id)},transaction);
    }
    await event.update(changes,{transaction});
    if(recheck) {
        const shifts=await event.getShifts({transaction,attributes:["shift_id"]});
        const ids=await assigned({shift_id:{[Op.in]:shifts.map(s=>s.shift_id)}},transaction);
        await verifySchedule([...new Set(ids)],lock);
    }
    if(cancelled||changed)return rosterNotice(event,event,cancelled?"cancelled":"updated",transaction);
    return event;
});
function ensureOpen(event) {
    check(event.status==="upcoming","Only upcoming events accept schedule changes.",409);
}
exports.addShift=mutate(async ({event,body,transaction})=>{
    ensureOpen(event);
    const row=await Shift.create({...shiftData(body),event_id:event.event_id},{transaction});
    await matching.setSkills(row.shift_id,body.skill_ids,transaction);
    return row;
},true);
exports.editShift=mutate(async ({event,shift,body,lock,transaction})=>{
    ensureOpen(event);
    const changes=shiftData(body);
    const ids=await assigned({shift_id:shift.shift_id},transaction);
    check(changes.capacity>=ids.length,"Capacity cannot be lower than current attendance.",409);
    const moved=shift.start_time.slice(0,5)!==changes.start_time||shift.end_time.slice(0,5)!==changes.end_time;
    if(moved) await protectHours({shift_id:shift.shift_id},transaction);
    await matching.setSkills(shift.shift_id,body.skill_ids,transaction);
    await shift.update(changes,{transaction});
    if(moved) await verifySchedule(ids,lock);
    if(moved)return rosterNotice(shift,event,"updated",transaction,shift);
    return shift;
});
exports.assign=mutate(async ({event,shift,body,lock,transaction})=>{
    ensureOpen(event);
    const volunteer_id=id(body.volunteer_id);
    const ids=await assigned({shift_id:shift.shift_id},transaction);
    check(!ids.includes(volunteer_id),"Already assigned to this shift.",409);
    check(ids.length<shift.capacity,"This shift is full.",409);
    const volunteer=await Volunteer.findByPk(volunteer_id,lock);
    check(volunteer && volunteer.status==="active","Select an active volunteer.",409);
    await matching.checkAvailability(volunteer_id,event.event_date,shift,transaction);
    const row=await ShiftAssignment.create({shift_id:shift.shift_id,volunteer_id},{transaction});
    await verifySchedule([volunteer_id],lock);
    return notice(row,event,"assigned",[{shift,volunteer}]);
},true);
exports.remove=mutate(async ({event,shift,req,transaction})=>{
    check(event.status!=="completed","Completed rosters are read-only.",409);
    await protectHours({shift_id:shift.shift_id,volunteer_id:id(req.params.volunteerId)},transaction);
    const count=await ShiftAssignment.destroy({where:{
        shift_id:shift.shift_id,volunteer_id:id(req.params.volunteerId)
    },transaction});
    check(count,"Assignment not found.",404);
    const volunteer=await Volunteer.findByPk(id(req.params.volunteerId),{transaction});
    return notice({removed:true},event,"removed",[{shift,volunteer}]);
});

async function protectHours(where,transaction){
    const present=await ShiftAssignment.findAll({where:{...where,[Op.or]:[{arrival_ms:{[Op.ne]:null}},{absent_at:{[Op.ne]:null}}]},attributes:["assignment_id"],limit:1,transaction});
    check(!present.length,"This assignment has attendance records. Its time, date and roster are protected.",409);
    const linked=await VolunteerHour.findOne({where,transaction});
    check(!linked,"Recorded hours are linked to this shift. Review them in Volunteer Hours first.",409);
}
