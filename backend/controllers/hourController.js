"use strict";
const {sequelize, Sequelize, Volunteer, VolunteerHour, Shift, ShiftAssignment, Event}=require("../models");
const {Op,Transaction}=Sequelize;

// Store hundredths in calculations and only convert to decimal for MySQL.
function requireValue(condition,message,status=400){
    if(!condition) throw Object.assign(new Error(message),{clientStatus:status});
}
function id(value){
    requireValue(["number","string"].includes(typeof value)&&/^[1-9]\d*$/.test(String(value))&&Number(value)<=2147483647,"Invalid record ID.");
    return Number(value);
}
function today(){
    const parts=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Beirut"}).format(new Date());
    return parts;
}
function parse(data){
    const volunteer_id=id(data.volunteer_id);
    const shift_id=data.shift_id==null?null:id(data.shift_id);
    const date=data.hours_date;
    requireValue(typeof date==="string" && /^[1-9]\d{3}-\d\d-\d\d$/.test(date) &&
        Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date &&
        date<=today(),"Enter a valid work date no later than today.");
    const value=data.hours;
    requireValue(["string","number"].includes(typeof value)&&/^\d{1,2}(\.\d{1,2})?$/.test(String(value))&&
        +value>0 && +value<=24,"Enter 0.01 to 24 hours with at most two decimal places.");
    return {volunteer_id,shift_id,hours_date:date,hours:Number(value).toFixed(2)};
}
function handle(fn,code=200){
    return async(req,res)=>{
        res.set("Cache-Control","no-store");
        try {
            const data=await fn(req);
            return res.status(code).json({success:true,data,today:today()});
        } catch(error){
            if(error.clientStatus) return res.status(error.clientStatus).json({success:false,message:error.message});
            console.error("Hours error",error.name,error.original?.code);
            return res.status(500).json({success:false,message:"Could not process hours. Refresh and retry."});
        }
    };
}
exports.list=handle(req=>VolunteerHour.findAll({
    where:req.query.volunteer_id===undefined?{}:{volunteer_id:id(req.query.volunteer_id)},
    include:[
        {model:Volunteer,as:"volunteer",attributes:["first_name","last_name"]},
        {model:Shift,as:"shift",attributes:["start_time","end_time"],include:[
            {model:Event,as:"event",attributes:["title","event_id"]}
        ]}
    ],
    order:[["hours_date","DESC"],["hours_id","DESC"]]
}));

async function write(req){
    const data=parse(req.body||{});
    const hoursId=req.params.id===undefined?null:id(req.params.id);
    return sequelize.transaction({isolationLevel:Transaction.ISOLATION_LEVELS.READ_COMMITTED},async transaction=>{
        const lock={transaction,lock:transaction.LOCK.UPDATE};
        // Use the same event -> shift -> volunteer lock order as scheduling.
        if(data.shift_id){
            const item=await Shift.findByPk(data.shift_id,{transaction});
            requireValue(item,"Shift not found.",404);
            const event=await Event.findByPk(item.event_id,lock);
            requireValue(event && event.status!=="cancelled" && event.event_date===data.hours_date,
                "The shift must be on the work date and cannot be cancelled.",409);
            const shift=await Shift.findByPk(data.shift_id,lock);
            const assigned=await ShiftAssignment.findOne({transaction,where:{
                shift_id:data.shift_id,volunteer_id:data.volunteer_id
            }});
            requireValue(shift && assigned,"This volunteer is not on the shift roster.",409);
            requireValue(!assigned.absent_at,"Undo the confirmed absence in Events & Shifts first.",409);
        }
        const person=await Volunteer.findByPk(data.volunteer_id,lock);
        requireValue(person,"Volunteer not found.",404);
        const original=hoursId?await VolunteerHour.findByPk(hoursId,lock):null;
        if(hoursId) requireValue(original && original.volunteer_id===data.volunteer_id,"Entry not found for this volunteer.",404);
        const where={volunteer_id:data.volunteer_id,hours_date:data.hours_date};
        if(hoursId)where.hours_id={[Op.ne]:hoursId};
        const existing=await VolunteerHour.findAll({where,transaction});
        requireValue(!existing.some(row=>row.shift_id===data.shift_id),
            data.shift_id?"Hours already recorded for this shift. Edit the existing entry.":"Edit the existing manual total for this date.",409);
        const total=existing.reduce((sum,row)=>sum+Math.round(row.hours*100),Math.round(data.hours*100));
        requireValue(total<=2400,"Daily hours cannot exceed 24.",409);
        return original?original.update(data,{transaction}):VolunteerHour.create(data,{transaction});
    });
}
exports.create=handle(write,201);
exports.edit=handle(write);

exports.history=handle(async req=>{
    const where={volunteer_id:id(req.params.id)};
    const include=()=>[{model:Shift,as:"shift",attributes:["shift_id","start_time","end_time"],
        include:[{model:Event,as:"event",attributes:["title","event_date","status"]}]}];
    const [hours,assignments]=await Promise.all([
        VolunteerHour.findAll({where,attributes:["shift_id","hours_date","hours"],include:include()}),
        ShiftAssignment.findAll({where,attributes:["assignment_id"],include:include()})
    ]);
    return {hours,shifts:assignments.map(a=>a.shift).filter(Boolean)};
});
