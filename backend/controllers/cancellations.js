"use strict";
const db=require("../models"),moment=require("moment-timezone");
const email=require("../utils/shiftEmail"),calendar=require("../utils/calendar");
const {sequelize,Cancellation,ShiftAssignment,VolunteerHour,Volunteer,Shift,Event}=db;
function check(value,message,status=409){
 if(!value)throw Object.assign(Error(message),{clientStatus:status});
}
function route(fn){
 return async(req,res)=>{
  res.set("Cache-Control","no-store");
  try{return res.json({success:true,data:await fn(req)});}
  catch(e){
   const duplicate=e.name==="SequelizeUniqueConstraintError";
   return res.status(duplicate?409:e.clientStatus||500).json({success:false,
    message:duplicate?"A request already exists for this assignment.":e.clientStatus?e.message:"Unable to process request. Refresh and try again."});
  }
 };
}
function future(date,time){
 return moment.tz(date+" "+time.slice(0,5),"YYYY-MM-DD HH:mm",true,"Asia/Beirut").valueOf()>Date.now();
}
function same(row,e,s){
 return row.event_id===e.event_id&&row.shift_id===s.shift_id&&row.event_date===e.event_date&&
 row.start_time===s.start_time&&row.end_time===s.end_time;
}
async function history(person){
 const sql="SELECT c.assignment_id,c.volunteer_id,c.event_id,c.shift_id,c.title,c.status,c.reason,c.requested_at,c.decided_at,CAST(c.event_date AS CHAR) AS event_date,c.start_time,c.end_time,v.first_name,v.last_name,a.assignment_id AS current_id,a.arrival_ms,"+
 "e.status AS event_status,CAST(e.event_date AS CHAR) AS current_date_value,s.start_time AS current_start,s.end_time AS current_end "+
 "FROM cancellation_requests c JOIN volunteers v ON c.volunteer_id=v.volunteer_id "+
 "LEFT JOIN shift_assignments a ON a.assignment_id=c.assignment_id AND a.volunteer_id=c.volunteer_id AND a.shift_id=c.shift_id "+
 "LEFT JOIN shifts s ON s.shift_id=a.shift_id AND s.event_id=c.event_id LEFT JOIN events e ON e.event_id=s.event_id "+
 (person?"WHERE c.volunteer_id=$person ":"")+"ORDER BY c.requested_at DESC";
 const rows=await sequelize.query(sql,{type:db.Sequelize.QueryTypes.SELECT,bind:person?{person}:{}});
 return rows.map(r=>{
  const current=r.current_id&&!r.arrival_ms&&r.event_status==="upcoming"&&r.current_date_value===r.event_date&&
   r.current_start===r.start_time&&r.current_end===r.end_time&&future(r.event_date,r.start_time);
  const {assignment_id,shift_id,event_id,title,event_date,start_time,end_time,reason,requested_at,decided_at}=r;
  return {assignment_id,shift_id,event_id,title,event_date,start_time,end_time,reason,requested_at,decided_at,
   status:r.status==="pending"&&!current?"closed":r.status,
   ...(person?{}:{volunteer_id:r.volunteer_id,name:r.first_name+" "+r.last_name})};
 });
}
exports.history=history;
exports.mine=route(req=>{check(req.session?.volunteerId,"Sign in again.",403);return history(req.session.volunteerId);});
exports.list=route(()=>history());
async function locked(req,deciding){
 const id=Number(req.params.id),body=req.body||{},reason=typeof body.reason==="string"?body.reason.trim():"";
 check(Number.isInteger(id)&&id>0&&id<=2147483647,"Invalid assignment.",400);
 if(deciding)check(["approved","rejected"].includes(body.status),"Choose approve or decline.",400);
 else check(reason&&reason.length<=500,"Enter a reason of up to 500 characters.",400);
 return sequelize.transaction({isolationLevel:db.Sequelize.Transaction.ISOLATION_LEVELS.READ_COMMITTED},async transaction=>{
  const lock={transaction,lock:transaction.LOCK.UPDATE};
  const seed=await ShiftAssignment.findByPk(id,{transaction});
  check(seed&&(deciding||seed.volunteer_id===req.session.volunteerId),"Assignment unavailable.",404);
  const item=await Shift.findByPk(seed.shift_id,{transaction});
  check(item,"Shift unavailable.");
  const event=await Event.findByPk(item.event_id,lock);
  const shift=await Shift.findByPk(item.shift_id,lock);
  const person=await Volunteer.findByPk(seed.volunteer_id,lock);
  const row=await ShiftAssignment.findByPk(id,lock);
  check(row&&person&&shift&&event&&row.volunteer_id===seed.volunteer_id&&row.shift_id===shift.shift_id&&shift.event_id===event.event_id,"Assignment changed.");
  check(event.status==="upcoming"&&future(event.event_date,shift.start_time),"Only future shifts can be cancelled.");
  check(!row.arrival_ms&&!row.departure_ms,"Attendance has already started.");
  const key={volunteer_id:row.volunteer_id,shift_id:row.shift_id};
  check(!await VolunteerHour.findOne({where:key,transaction}),"This assignment has recorded hours.");
  const request=await Cancellation.findByPk(id,lock);
  if(!deciding){
   check(!request,"You already requested cancellation for this assignment.");
   await Cancellation.create({...key,assignment_id:id,event_id:event.event_id,title:event.title,event_date:event.event_date,
    start_time:shift.start_time,end_time:shift.end_time,reason,status:"pending",requested_at:new Date()},{transaction});
   return {status:"pending"};
  }
  check(request?.status==="pending"&&request.volunteer_id===row.volunteer_id&&same(request,event,shift),"Request already resolved or schedule changed.");
  await request.update({status:body.status,staff_id:req.session.userId,decided_at:new Date()},{transaction});
  if(body.status==="approved")await row.destroy({transaction});
  return {event,shift,person,status:body.status};
 });
}
exports.create=route(req=>locked(req,false));
exports.decide=route(async req=>{
 const {event,shift,person,status}=await locked(req,true);
 if(status==="approved")calendar.sync(person.volunteer_id).catch(()=>{});
 let mail="failed";
 try{mail=await email.deliver(event,shift,person,process.env,undefined,status);}catch{}
 return {status,mail};
});
