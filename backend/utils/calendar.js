"use strict";
const crypto=require("node:crypto");
const moment=require("moment-timezone");
const {CalendarLink,Volunteer,ShiftAssignment,Shift,Event}=require("../models");
const env=process.env,zone="Asia/Beirut",scope="https://www.googleapis.com/auth/calendar.app.created";
const redirect="http://localhost:3000/api/calendar/callback";
const ready=()=>Boolean(env.GCAL_CLIENT_ID&&env.GCAL_CLIENT_SECRET&&/^[a-f0-9]{64}$/i.test(env.GCAL_KEY));
function cipher(id,value,decode=false){
 const key=Buffer.from(env.GCAL_KEY,"hex"),raw=Buffer.from(value,decode?"base64":"utf8");
 const iv=decode?raw.subarray(0,12):crypto.randomBytes(12);
 const c=(decode?crypto.createDecipheriv:crypto.createCipheriv)("aes-256-gcm",key,iv);
 c.setAAD(Buffer.from(String(id)));
 if(decode){
  c.setAuthTag(raw.subarray(12,28));
  return Buffer.concat([c.update(raw.subarray(28)),c.final()]).toString();
 }
 const data=Buffer.concat([c.update(raw),c.final()]);
 return Buffer.concat([iv,c.getAuthTag(),data]).toString("base64");
}
async function request(url,options){
 const r=await fetch(url,{...options,signal:AbortSignal.timeout(12000)});
 const data=r.status===204?{}:await r.json().catch(()=>({}));
 if(!r.ok)throw Object.assign(Error("Calendar request failed"),{status:r.status,expired:data.error==="invalid_grant"});
 return data;
}
const token=params=>request("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({
 client_id:env.GCAL_CLIENT_ID,client_secret:env.GCAL_CLIENT_SECRET,...params})});
const google=access=>(method,path,data)=>request("https://www.googleapis.com/calendar/v3/calendars"+path,{
 method,headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify(data)});
function desired(shifts){
 const out={};
 for(const s of shifts){
  const e=s.event;
  if(e.status!=="upcoming")continue;
  const time=t=>({dateTime:e.event_date+"T"+t.slice(0,5)+":00",timeZone:zone});
  const item={summary:e.title,location:e.location||"",description:e.description||"",start:time(s.start_time),end:time(s.end_time)};
  const until=moment.tz(item.end.dateTime,zone).valueOf();
  if(until>Date.now())out[s.shift_id]={item,until,hash:crypto.createHash("sha256").update(JSON.stringify(item)).digest("hex")};
 }
 return out;
}
// Persist an event ID before insertion so a lost response can be retried safely.
async function reconcile(link,wanted,api){
 const entries=JSON.parse(link.entries);
 const save=()=>link.update({entries:JSON.stringify(entries)});
 const path="/"+encodeURIComponent(link.calendar_id)+"/events";
 for(const [key,old] of Object.entries(entries)){
  if(wanted[key])continue;
  if(old.until>Date.now()){
   try{await api("DELETE",path+"/"+old.id);}catch(e){if(![404,410].includes(e.status))throw e;}
  }
  delete entries[key];await save();
 }
 for(const [key,{item,until,hash}] of Object.entries(wanted)){
  if(entries[key]?.hash===hash)continue;
  if(!entries[key]){
   entries[key]={id:crypto.randomBytes(16).toString("hex"),until};await save();
  }
  const old=entries[key],url=path+"/"+old.id;
  if(old.hash)await api("PATCH",url,item);
  else try{await api("POST",path,{...item,id:old.id});}
  catch(e){if(e.status!==409)throw e;await api("PATCH",url,item);}
  entries[key]={id:old.id,until,hash};await save();
 }
}
const running=new Map();
function sync(id){
 if(running.has(id))return running.get(id);
 const job=run(id).finally(()=>running.delete(id));running.set(id,job);return job;
}
async function run(id){
 const link=await CalendarLink.findByPk(id);
 if(!link||!ready())return;
 try{
  const v=await Volunteer.findByPk(id,{attributes:["status"]});
  if(v?.status!=="active")return;
  const rows=await ShiftAssignment.findAll({where:{volunteer_id:id},include:[{model:Shift,as:"shift",required:true,
   include:[{model:Event,as:"event",required:true,where:{status:"upcoming"}}]}]});
  let api;
  await reconcile(link,desired(rows.map(r=>r.shift)),async(...args)=>{
   if(!api){
    const t=await token({grant_type:"refresh_token",refresh_token:cipher(id,link.credential,true)});
    api=google(t.access_token);
   }
   return api(...args);
  });
  await link.update({checked:new Date(),problem:null});
 }catch(e){
  await link.update({problem:e.expired?"Google access expired. Disconnect and reconnect.":"Sync incomplete. Retry or check Google access."});
 }
}
let busy=false;
async function tick(){
 if(busy||!ready()||env.NODE_ENV==="test")return;
 busy=true;
 try{for(const row of await CalendarLink.findAll({attributes:["volunteer_id"]}))await sync(row.volunteer_id);}
 catch{console.warn("Calendar worker unavailable. Check the migration.");}finally{busy=false;}
}
function mount(app,auth){
 const route=fn=>[auth,async(req,res)=>{
  res.set("Cache-Control","no-store");
  try{await fn(req,res,req.session.volunteerId);}
  catch{res.status(503).json({success:false,message:"Calendar unavailable. Check configuration and retry."});}
 }];
 const ok=(res,data={})=>res.json({success:true,data});
 app.get("/api/calendar",...route(async(req,res,id)=>{
  const link=await CalendarLink.findByPk(id,{attributes:["checked","problem"]});
  ok(res,{configured:ready(),connected:!!link,checked:link?.checked,problem:link?.problem});
 }));
 app.post("/api/calendar/connect",...route(async(req,res,id)=>{
  if(!ready()||await CalendarLink.findByPk(id))throw Error();
  const state=crypto.randomBytes(32).toString("hex");
  req.session.calendarState={id,state,until:Date.now()+600000};
  ok(res,{url:"https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({
   client_id:env.GCAL_CLIENT_ID,redirect_uri:redirect,response_type:"code",scope,state,access_type:"offline",prompt:"consent select_account"})});
 }));
 app.get("/api/calendar/callback",...route(async(req,res,id)=>{
  const pending=req.session.calendarState;delete req.session.calendarState;
  const fail=()=>res.redirect("/volunteer/profile?calendar=failed");
  if(!ready()||pending?.id!==id||pending.until<Date.now()||pending.state!==req.query.state||typeof req.query.code!=="string")return fail();
  try{
   if(await CalendarLink.findByPk(id))return fail();
   const t=await token({grant_type:"authorization_code",code:req.query.code,redirect_uri:redirect});
   if(!t.refresh_token||!t.access_token)return fail();
   const cal=await google(t.access_token)("POST","",{summary:"Roundhouse Shifts",timeZone:zone});
   await CalendarLink.create({volunteer_id:id,credential:cipher(id,t.refresh_token),calendar_id:cal.id,entries:"{}"});
   sync(id).catch(()=>{});
   res.redirect("/volunteer/profile?calendar=connected");
  }catch{return fail();}
 }));
 app.post("/api/calendar/sync",...route(async(req,res,id)=>{await sync(id);ok(res);}));
 app.post("/api/calendar/disconnect",...route(async(req,res,id)=>{
  delete req.session.calendarState;
  await running.get(id);
  await CalendarLink.destroy({where:{volunteer_id:id}});
  ok(res);
 }));
}
module.exports={mount,sync,tick,reconcile,cipher,desired};
