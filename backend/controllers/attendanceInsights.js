"use strict";
const moment=require("moment-timezone");
const {sequelize,Sequelize,Event,Shift,ShiftAssignment,VolunteerHour}=require("../models");
const zone="Asia/Beirut";
function timestamp(day,time){
 return moment.tz(day+" "+time.slice(0,5),"YYYY-MM-DD HH:mm",true,zone).valueOf();
}
const percent=(n,d)=>d?Math.round(n*100/d):null;
function summarize(rows,now=Date.now()){
 const counts={present:0,absent:0,unknown:0,onTime:0,late:0,missingCheckout:0};
 for(const r of rows){
  if(r.status!=="completed"||!(timestamp(r.day,r.end_time)<=now))continue;
  if(r.arrival_ms){
   counts.present++;
   if(!r.departure_ms)counts.missingCheckout++;
   // The scheduled minute is inclusive, regardless of seconds.
   if(Number(r.arrival_ms)<timestamp(r.day,r.start_time)+60000)counts.onTime++;
   else counts.late++;
  }else if(Number(r.logged)>0)counts.present++;
  else if(r.absent_at)counts.absent++;
  else counts.unknown++;
 }
 return {...counts,attendance:percent(counts.present,counts.present+counts.absent),
  punctuality:percent(counts.onTime,counts.onTime+counts.late)};
}
exports.summarize=summarize;
function ensure(ok,message,status=409){
 if(!ok)throw Object.assign(new Error(message),{statusCodeSafe:status});
}
function route(fn){
 return async(req,res)=>{
  res.set("Cache-Control","no-store");
  try{return res.json({success:true,data:await fn(req)});}
  catch(e){return res.status(e.statusCodeSafe||500).json({success:false,message:e.statusCodeSafe?e.message:"Attendance unavailable. Refresh and try again."});}
 };
}
function summary(req,personal){
 const period=req.query.days||"all";
 ensure(["all","30","90"].includes(period),"Invalid period.",400);
 const bind={};
 let filters="";
 if(personal){
  ensure(req.session?.role==="volunteer"&&req.session.volunteerId,"Volunteer access required.",403);
  bind.person=req.session.volunteerId;filters+=" AND a.volunteer_id=$person";
 }
 if(period!=="all"){
  bind.since=moment.tz(zone).subtract(Number(period)-1,"days").format("YYYY-MM-DD");
  filters+=" AND e.event_date >= $since";
 }
 return sequelize.query("SELECT CAST(e.event_date AS CHAR) AS day,e.status,s.start_time,s.end_time,"+
  "a.arrival_ms,a.departure_ms,a.absent_at,EXISTS(SELECT 1 FROM volunteer_hours h WHERE h.shift_id=a.shift_id "+
  "AND h.volunteer_id=a.volunteer_id AND h.hours>0) AS logged FROM shift_assignments a "+
  "JOIN shifts s ON s.shift_id=a.shift_id JOIN events e ON e.event_id=s.event_id WHERE e.status='completed'"+filters,
  {type:Sequelize.QueryTypes.SELECT,bind}).then(rows=>summarize(rows));
}
exports.staff=route(req=>summary(req,false));
exports.mine=route(req=>summary(req,true));
exports.mark=route(async req=>{
 const id=Number(req.params.id),absent=req.body?.absent;
 ensure(req.session?.role==="staff"&&req.session.userId,"Staff access required.",403);
 ensure(Number.isSafeInteger(id)&&id>0&&typeof absent==="boolean","Invalid attendance update.",400);
 return sequelize.transaction({isolationLevel:Sequelize.Transaction.ISOLATION_LEVELS.READ_COMMITTED},async transaction=>{
  const lock={transaction,lock:transaction.LOCK.UPDATE};
  const original=await ShiftAssignment.findByPk(id,{transaction});
  ensure(original,"Assignment unavailable.");
  const item=await Shift.findByPk(original.shift_id,{transaction});
  ensure(item,"Shift unavailable.");
  const event=await Event.findByPk(item.event_id,lock);
  const shift=await Shift.findByPk(original.shift_id,lock);
  const row=await ShiftAssignment.findByPk(id,lock);
  ensure(row&&event&&shift&&row.shift_id===shift.shift_id&&shift.event_id===event.event_id,"Schedule changed.");
  ensure(Boolean(row.absent_at)!==absent,"Attendance already changed. Refresh the page.");
  if(absent){
   ensure(event.status==="completed"&&timestamp(event.event_date,shift.end_time)<=Date.now(),"Complete the event after the shift ends first.");
   ensure(!row.arrival_ms&&!row.departure_ms,"Attendance is already recorded.");
   const logged=await VolunteerHour.findOne({where:{volunteer_id:row.volunteer_id,shift_id:row.shift_id},transaction});
   ensure(!logged,"Hours are already recorded.");
  }
  await row.update({absent_at:absent?new Date():null,absent_by:absent?req.session.userId:null},{transaction});
  return {absent};
 });
});
