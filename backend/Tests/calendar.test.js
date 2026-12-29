"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {desired,reconcile,cipher}=require("../utils/calendar");
const row={shift_id:5,event:{title:"Garden",status:"upcoming",event_date:"2099-01-01"},start_time:"08:00",end_time:"11:00"};
test("Only upcoming shifts are exported in Beirut time",()=>{
 assert.equal(desired([row])[5].item.start.timeZone,"Asia/Beirut");
 for(const status of ["completed","cancelled"])assert.deepEqual(desired([{...row,event:{...row.event,status}}]),{});
});
const link=()=>({calendar_id:"a@b",entries:"{}",async update(fields){Object.assign(this,fields);}});
test("Create once, update in place and delete after removal",async()=>{
 const l=link(),calls=[],api=async(...args)=>calls.push(args);
 await reconcile(l,desired([row]),api);
 await reconcile(l,desired([row]),api);
 await reconcile(l,desired([{...row,end_time:"12:00"}]),api);
 await reconcile(l,{},api);
 assert.deepEqual(calls.map(c=>c[0]),["POST","PATCH","DELETE"]);
 assert.ok(calls[1][1].endsWith(calls[0][2].id));assert.equal(calls[1][1],calls[2][1]);
});
test("Lost insert response retries with the same calendar event ID",async()=>{
 const l=link(),wanted=desired([row]);
 await assert.rejects(reconcile(l,wanted,async()=>{throw Error();}));
 const id=JSON.parse(l.entries)[5].id;
 await reconcile(l,wanted,async(method,path,item)=>{
  if(method==="POST"){assert.equal(item.id,id);throw {status:409};}
  assert.ok(path.endsWith(id));
 });
 assert.equal(JSON.parse(l.entries)[5].hash,wanted[5].hash);
});
test("Stored authorization is bound to the volunteer",()=>{
 process.env.GCAL_KEY=require("node:crypto").randomBytes(32).toString("hex");
 const sealed=cipher(1,"test-token");
 assert.equal(cipher(1,sealed,true),"test-token");assert.throws(()=>cipher(2,sealed,true));
});
test("Email directions use the chosen pin",()=>{
 const mail=require("../utils/shiftEmail").message({...row.event,location:"Venue | GPS: 33.8,35.5"},row,{});
 assert.match(mail.text,/destination=33.8%2C35.5/);
});
