"use strict";
const {createHash}=require("node:crypto");
const {sequelize,Sequelize}=require("../models");
const cancellations=require("./cancellations");
const select=(sql,bind={})=>sequelize.query(sql,{bind,type:Sequelize.QueryTypes.SELECT});
function owner(s){
 if(!Number.isSafeInteger(s?.userId)||s.userId<=0)return null;
 if(s.role==="staff")return {role:"staff",id:s.userId};
 if(s.role==="volunteer"&&Number.isSafeInteger(s.volunteerId)&&s.volunteerId>0)
  return {role:"volunteer",id:s.userId,person:s.volunteerId};
 return null;
}
async function feed(user){
 const items=[],person=user.person;
 function add(source,at,label,text,url){
  const stamp=new Date(at).getTime();
  if(!at||!Number.isFinite(stamp))return;
  const key=createHash("sha256").update(JSON.stringify([user,source,stamp,label,text])).digest("hex");
  items.push({key,stamp,label,text,url});
 }
 const posts=await select("SELECT announcement_id,title,updated_at FROM announcements ORDER BY updated_at DESC,announcement_id DESC LIMIT 50");
 for(const p of posts)add("post"+p.announcement_id,p.updated_at,"Announcement",p.title,
  (person?"/volunteer":"")+"/announcements#post-"+p.announcement_id);
 const requests=await cancellations.history(person);
 for(const r of requests){
  if(!person&&r.status==="pending")add("request"+r.assignment_id,r.requested_at,"Cancellation requested",r.name+" · "+r.title+" · "+r.event_date,"/events?id="+r.event_id+"&request="+r.assignment_id);
  if(person&&["approved","rejected"].includes(r.status))add("decision"+r.assignment_id,r.decided_at,
   r.status==="approved"?"Cancellation approved":"Cancellation declined",r.title+" · "+r.event_date,"/volunteer/shifts?decision="+r.assignment_id);
 }
 if(person){
  const shifts=await select(`SELECT a.assignment_id,e.title,CAST(e.event_date AS CHAR) AS day,s.start_time,s.end_time,e.status,
   GREATEST(a.created_at,s.updated_at,e.updated_at) AS changed,a.created_at
   FROM shift_assignments a JOIN shifts s ON s.shift_id=a.shift_id JOIN events e ON e.event_id=s.event_id
   WHERE a.volunteer_id=$person AND e.status IN ('upcoming','cancelled')
   ORDER BY changed DESC,a.assignment_id DESC LIMIT 50`,{person});
  for(const r of shifts)add("shift"+r.assignment_id,r.changed,r.status==="cancelled"?"Event cancelled":
    +new Date(r.changed)>+new Date(r.created_at)?"Schedule updated":"Shift assigned",
    r.title+" · "+r.day+" · "+r.start_time.slice(0,5)+"–"+r.end_time.slice(0,5),"/volunteer/shifts?assignment="+r.assignment_id);
  const hours=await select(`SELECT hours_id,hours,CAST(hours_date AS CHAR) AS day,updated_at
   FROM volunteer_hours WHERE volunteer_id=$person ORDER BY updated_at DESC,hours_id DESC LIMIT 50`,{person});
  for(const r of hours)add("hours"+r.hours_id,r.updated_at,"Hours recorded",Number(r.hours)+" h · "+r.day,"/volunteer/hours?entry="+r.hours_id);
 }else{
  const reviews=await select(`SELECT r.event_id,r.volunteer_id,r.updated_at,e.title FROM event_reviews r
    JOIN events e ON e.event_id=r.event_id WHERE e.status='completed'
    ORDER BY r.updated_at DESC,r.event_id,r.volunteer_id LIMIT 50`);
  for(const r of reviews)add("review"+r.event_id+"-"+r.volunteer_id,r.updated_at,"Event feedback",r.title,"/events?id="+r.event_id+"&tab=reviews");
 }
 return items.sort((a,b)=>b.stamp-a.stamp||a.key.localeCompare(b.key)).slice(0,50);
}
function route(write){
 return async(req,res)=>{
  res.set("Cache-Control","private, no-store");
  const fail=(status,message)=>res.status(status).json({success:false,message});
  const user=owner(req.session);
  if(!user)return fail(403,"Sign in again.");
  const keys=req.body?.keys;
  if(write&&(!Array.isArray(keys)||!keys.length||keys.length>50||keys.some(k=>typeof k!=="string"||!/^[0-9a-f]{64}$/.test(k))))
   return fail(400,"Invalid notification selection.");
  try{
   const items=await feed(user);
   const bind={aud:user.role,account:user.id};
   if(write){
    const selected=items.filter(i=>keys.includes(i.key));
    if(selected.length){
     const values=selected.map((i,n)=>{bind["s"+n]=i.key;return "($aud,$account,$s"+n+",CURRENT_TIMESTAMP)";});
     await sequelize.query("INSERT INTO notification_reads (audience,account_id,item_key,read_at) VALUES "+values.join(",")+
      " ON DUPLICATE KEY UPDATE read_at=read_at",{bind:{...bind}});
    }
   }
   const slots=items.map((i,n)=>{bind["k"+n]=i.key;return "$k"+n;});
   const receipts=items.length?await select("SELECT item_key FROM notification_reads WHERE audience=$aud AND account_id=$account AND item_key IN ("+slots.join(",")+")",bind):[];
   const read=new Set(receipts.map(r=>r.item_key));
   return res.json({success:true,data:items.map(i=>({...i,read:read.has(i.key)}))});
  }catch{return fail(500,"Could not load notifications.");}
 };
}
module.exports={list:route(false),read:route(true),feed,owner};
