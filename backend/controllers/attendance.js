"use strict";
const crypto=require("node:crypto"),qr=require("qrcode"),moment=require("moment-timezone");
const {sequelize,ShiftAssignment,Shift,Event,Volunteer}=require("../models");
const passes=new Map();
const ttl=300000;
function check(ok,message){
 if(!ok)throw Object.assign(Error(message),{publicMessage:message});
}
function route(fn){
 return async(req,res)=>{
  res.set("Cache-Control","no-store");
  try{
   const id=Number(req.params.id);
   check(Number.isSafeInteger(id)&&id>0&&id<=2147483647,"Invalid shift.");
   const data=await fn(req,id);
   return res.json({success:true,data});
  }catch(e){
   return res.status(e.publicMessage?409:500).json({success:false,message:e.publicMessage||"Attendance unavailable. Refresh and try again."});
  }
 };
}
function transition(event,shift,row,now){
 check(event.status==="upcoming","This event is closed.");
 check(!row.departure_ms,"Already checked out.");
 const at=time=>moment.tz(event.event_date+" "+time.slice(0,5),"YYYY-MM-DD HH:mm","Asia/Beirut").valueOf();
 const start=at(shift.start_time),end=at(shift.end_time);
 if(!row.arrival_ms){
  check(now>=start-15*60000&&now<end,"Check-in opens 15 minutes before the shift and closes at shift end.");
  return "in";
 }
 check(now>=Number(row.arrival_ms)&&now<=end+2*3600000,"Checkout window closed. Review hours manually.");
 return "out";
}
exports.transition=transition;
exports.issue=route(async(req,id)=>{
 const volunteer_id=req.session.volunteerId;
 const row=await ShiftAssignment.findOne({where:{shift_id:id,volunteer_id}});
 check(row,"Assignment not found.");
 const shift=await Shift.findByPk(id),event=await Event.findByPk(shift.event_id);
 const now=Date.now(),action=transition(event,shift,row,now);
 for(const [key,value] of passes)if(value.until<=now||value.assignment===row.assignment_id)passes.delete(key);
 const code=crypto.randomBytes(6).toString("hex").toUpperCase();
 passes.set(code,{until:now+ttl,assignment:row.assignment_id,id,volunteer_id,action});
 return {action,code,image:await qr.toDataURL(code,{width:224,margin:4})};
});
exports.scan=route(async(req,id)=>{
 const code=String(req.body?.code||"").trim().toUpperCase(),pass=passes.get(code);
 check(pass&&pass.id===id&&pass.until>Date.now(),"Invalid or expired code for this shift. Ask for a new pass.");
 const action=req.body.action;
 check(action==="preview"||action===pass.action,"Request a new pass for the next action.");
 return sequelize.transaction(async transaction=>{
  const lock={transaction,lock:transaction.LOCK.UPDATE};
  const item=await Shift.findByPk(id,{transaction});
  check(item,"Shift unavailable.");
  const event=await Event.findByPk(item.event_id,lock);
  const shift=await Shift.findByPk(id,lock);
  const person=await Volunteer.findByPk(pass.volunteer_id,lock);
  check(person?.status==="active","Volunteer unavailable.");
  const row=await ShiftAssignment.findOne({...lock,where:{assignment_id:pass.assignment,shift_id:id,volunteer_id:pass.volunteer_id}});
  const now=Date.now();
  check(row&&passes.get(code)===pass&&now<pass.until,"Request a new pass.");
  check(transition(event,shift,row,now)===pass.action,"Attendance already changed.");
  if(action!=="preview"){
   await row.update(action==="in"?{arrival_ms:now}:{departure_ms:now},{transaction});
   transaction.afterCommit(()=>{passes.delete(code);});
  }
  return {name:person.first_name+" "+person.last_name,action:pass.action};
 });
});
