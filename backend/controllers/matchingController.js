"use strict";
const {sequelize,Sequelize,Volunteer,WeeklyWindow,DayOff,ShiftSkill,Skill,Shift,Event}=require("../models");
const {validate,availability,rank,requireValue}=require("../utils/matching");
function id(n){
    requireValue(/^[1-9]\d*$/.test(String(n))&&Number.isSafeInteger(Number(n))&&Number(n)<=2147483647,"Invalid ID.");
    return Number(n);
}
const handler=fn=>async(req,res)=>{
    res.set("Cache-Control","no-store");
    try{return res.json({success:true,data:await fn(req)});}
    catch(e){
        if(e.publicStatus)return res.status(e.publicStatus).json({success:false,message:e.message});
        console.error("Matching error",e.name,e.original?.code);
        return res.status(500).json({success:false,message:"Could not load or save scheduling details. Check migrations and retry."});
    }
};
async function read(person,transaction){
    const options={where:{volunteer_id:person},transaction,raw:true};
    const weekly=await WeeklyWindow.findAll({...options,order:[["weekday","ASC"]]});
    const days=await DayOff.findAll({...options,order:[["off_date","ASC"]]});
    return {weekly:weekly.map(w=>({weekday:w.weekday,start_time:w.start_time.slice(0,5),end_time:w.end_time.slice(0,5)})),dates:days.map(d=>d.off_date)};
}
exports.mine=handler(req=>read(id(req.session.volunteerId)));
exports.staff=handler(req=>read(id(req.params.person)));
exports.save=handler(req=>{
    const volunteer_id=id(req.session.volunteerId),data=validate(req.body);
    return sequelize.transaction(async transaction=>{
        const person=await Volunteer.findByPk(volunteer_id,{transaction,lock:transaction.LOCK.UPDATE});
        requireValue(person?.status==="active","Account unavailable.",403);
        for(const model of [WeeklyWindow,DayOff])await model.destroy({where:{volunteer_id},transaction});
        if(data.weekly.length)await WeeklyWindow.bulkCreate(data.weekly.map(w=>({...w,volunteer_id})),{transaction});
        if(data.dates.length)await DayOff.bulkCreate(data.dates.map(off_date=>({off_date,volunteer_id})),{transaction});
        return data;
    });
});
exports.checkAvailability=async(person,date,shift,transaction)=>{
    const state=availability(await read(person,transaction),date,shift);
    requireValue(["Unknown","Available"].includes(state),"Volunteer unavailable for this time. Refresh the shortlist.",409);
};
exports.setSkills=async(shift_id,ids,transaction)=>{
    if(ids===undefined)return;
    requireValue(Array.isArray(ids)&&ids.length<=100&&ids.every(n=>Number.isInteger(n)&&n>0&&n<=2147483647)&&new Set(ids).size===ids.length,"Choose distinct skills.");
    if(ids.length)requireValue(await Skill.count({where:{skill_id:ids},transaction})===ids.length,"Unknown skill.");
    await ShiftSkill.destroy({where:{shift_id},transaction});
    if(ids.length)await ShiftSkill.bulkCreate(ids.map(skill_id=>({shift_id,skill_id})),{transaction});
};
exports.suggestions=handler(async req=>{
    const event_id=id(req.params.eventId),shift_id=id(req.params.shiftId);
    const shift=await Shift.findOne({where:{event_id,shift_id},include:[
        {model:Event,as:"event"},{model:Skill,as:"targetSkills",through:{attributes:[]}}
    ]});
    requireValue(shift,"Shift not found.",404);
    const date=shift.event.event_date,targets=shift.targetSkills;
    requireValue(shift.event.status==="upcoming","Event is closed.",409);
    const select=(sql,params={})=>sequelize.query(sql,{type:Sequelize.QueryTypes.SELECT,replacements:params});
    const [volunteers,roster,history]=await Promise.all([
        Volunteer.findAll({where:{status:"active"},attributes:["volunteer_id","first_name","last_name","email","status"],
            include:[{model:Skill,as:"skills",attributes:["skill_id","skill_name"],through:{attributes:[]}},
                {model:WeeklyWindow,as:"volunteer_availability",separate:true},
                {model:DayOff,as:"volunteer_unavailability",where:{off_date:date},separate:true,required:false}]}),
        select(`SELECT a.volunteer_id,s.shift_id,s.start_time,s.end_time,CAST(e.event_date AS CHAR) AS event_date
            FROM shift_assignments a JOIN shifts s ON s.shift_id=a.shift_id JOIN events e ON e.event_id=s.event_id
            WHERE e.status <> 'cancelled' AND e.event_date BETWEEN DATE_SUB(:date,INTERVAL 6 DAY) AND :date`,{date}),
        select(`SELECT h.volunteer_id,COUNT(DISTINCT h.shift_id) AS total FROM volunteer_hours h
            JOIN shifts s ON s.shift_id=h.shift_id JOIN events e ON e.event_id=s.event_id
            WHERE e.status='completed' AND h.hours_date < :date AND h.hours>0
            ${targets.length?"AND EXISTS (SELECT 1 FROM shift_skills sk WHERE sk.shift_id=h.shift_id AND sk.skill_id IN (:ids))":""}
            GROUP BY h.volunteer_id`,{date,ids:targets.map(t=>t.skill_id)})
    ]);
    requireValue(roster.filter(r=>r.shift_id===shift_id).length<shift.capacity,"Shift is full.",409);
    const counts=new Map(history.map(h=>[h.volunteer_id,Number(h.total)]));
    const byId=new Map();
    for(const r of roster){
        if(!byId.has(r.volunteer_id))byId.set(r.volunteer_id,[]);
        byId.get(r.volunteer_id).push(r);
    }
    const people=volunteers.map(v=>{
        const rows=byId.get(v.volunteer_id)||[];
        return {volunteer_id:v.volunteer_id,first_name:v.first_name,last_name:v.last_name,email:v.email,status:v.status,
            skills:v.skills,weekly:v.volunteer_availability,dates:v.volunteer_unavailability.map(d=>d.off_date),
            experience:counts.get(v.volunteer_id)||0,load:rows.length,
            assigned:rows.some(r=>r.shift_id===shift_id),
            conflict:rows.some(r=>String(r.event_date).slice(0,10)===date&&r.start_time<shift.end_time&&shift.start_time<r.end_time)};
    });
    return {targets:targets.map(t=>t.skill_name),people:rank(people,targets,date,shift)};
});
