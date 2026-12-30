"use strict";
const moment=require("moment-timezone");
const {ShiftAssignment,Shift,Event,Volunteer,ShiftReminder,Sequelize}=require("../models");
const {deliver}=require("./shiftEmail");
const zone="Asia/Beirut",day=86400000;
function due(row,now){
 const s=row?.shift,e=s?.event,v=row?.volunteer;
 if(!e||e.status!=="upcoming"||v?.status!=="active"||row.arrival_ms||row.departure_ms)return null;
 if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v.email)||/\.(invalid|example|test)$/i.test(v.email))return null;
 const start=moment.tz(e.event_date+" "+s.start_time.slice(0,5),"YYYY-MM-DD HH:mm",true,zone).valueOf();
 // Late assignments already trigger an assignment notification.
 if(!(start>now&&start-now<=day&&new Date(row.assigned_at).getTime()<=start-day))return null;
 return start;
}
function query(now){
 const local=ms=>moment.tz(ms,zone).format("YYYY-MM-DD");
 return {attributes:["assignment_id","assigned_at","arrival_ms","departure_ms"],
  include:[{model:Volunteer,as:"volunteer",required:true,where:{status:"active"},attributes:["first_name","email","status"]},
   {model:Shift,as:"shift",required:true,attributes:["shift_id","start_time","end_time"],include:[
    {model:Event,as:"event",required:true,attributes:["event_date","title","description","location","status"],
     where:{status:"upcoming",event_date:{[Sequelize.Op.between]:[local(now),local(now+day)]}}}
   ]}]};
}
async function run({preview=false,env=process.env,clock=Date.now,send=deliver}={}){
 const channel=env.SHIFT_EMAIL_MODE;
 const counts={due:0,previous:0,sent:0,self:0,failed:0,skipped:0};
 if(!preview&&(env.SHIFT_REMINDERS!=="on"||env.NODE_ENV==="test"||!["live","self"].includes(channel)))return counts;
 const now=clock(),rows=await ShiftAssignment.findAll(query(now));
 for(const row of rows){
  const start_ms=due(row,now);
  if(!start_ms)continue;
  const key={assignment_id:row.assignment_id,start_ms,channel:channel==="self"?"self":"live"};
  if(await ShiftReminder.findOne({where:key})){counts.previous++;continue;}
  counts.due++;
  if(preview)continue;
  let claim;
  try{
   claim=await ShiftReminder.create({...key,outcome:"pending",attempted_at:new Date(clock())});
  }catch(err){
   if(err.name==="SequelizeUniqueConstraintError")continue;
   if(err.name==="SequelizeForeignKeyConstraintError")continue;
   throw err;
  }
  // Refresh after claiming in case of cancellation, reassignment or a long queue.
  const fresh=await ShiftAssignment.findByPk(row.assignment_id,query(clock()));
  if(due(fresh,clock())!==start_ms){await claim.destroy();counts.skipped++;continue;}
  let outcome="failed";
  try{
   const result=await send(fresh.shift.event,fresh.shift,fresh.volunteer,env,undefined,"reminder");
   if(["sent","self","skipped"].includes(result))outcome=result;
  }catch{/* A lost reply may mean the provider accepted the message. */}
  counts[outcome]++;
  await claim.update({outcome});
 }
 return counts;
}
function start(){
 if(process.env.SHIFT_REMINDERS!=="on"||process.env.NODE_ENV==="test")return;
 let busy=false;
 async function tick(){
  if(busy)return;
  busy=true;
  try{
   const counts=await run();
   if(counts.due)console.log("Shift reminders",counts);
  }catch{console.error("Reminder check failed. Check the migration and database connection.");}
  finally{busy=false;}
 }
 console.log("Reminder scheduler enabled. Email mode",process.env.SHIFT_EMAIL_MODE||"preview");
 tick();setInterval(tick,60000).unref();
}
module.exports={due,query,run,start};
