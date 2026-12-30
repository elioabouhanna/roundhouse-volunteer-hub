"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {ShiftAssignment,ShiftReminder,sequelize}=require("../models");
const {run,due,query}=require("../utils/reminders");
const {message,deliver}=require("../utils/shiftEmail");
const now=Date.parse("2027-01-14T07:00Z"),env={SHIFT_REMINDERS:"on",SHIFT_EMAIL_MODE:"live"};
const sample=()=>({assignment_id:8,assigned_at:new Date(now-100000),
 shift:{shift_id:4,start_time:"09:00:00",end_time:"12:00:00",event:{status:"upcoming",event_date:"2027-01-15",title:"Garden",location:"Beirut"}},
 volunteer:{email:"demo@example.org",status:"active",first_name:"Demo"}});
test("Reminder window uses Beirut time, including summer, with no late or past mail",()=>{
 const row=sample();
 assert.equal(due(row,now-1),null);
 assert.equal(due(row,now),now+86400000);
 assert.equal(due(row,now+86400000),null);
 assert.equal(due({...row,assigned_at:new Date(now+1)},now+30000),null);
 row.shift.event.event_date="2027-07-15";
 assert.equal(due(row,Date.parse("2027-07-14T06:00Z")),Date.parse("2027-07-15T06:00Z"));
});
test("Inactive, cancelled, completed, checked-in and demo records excluded",()=>{
 for(const modify of [r=>r.volunteer.status="inactive",r=>r.arrival_ms=now,r=>r.shift.event.status="cancelled",
   r=>r.shift.event.status="completed",r=>r.volunteer.email="demo@example.invalid"]){
  const row=sample();modify(row);assert.equal(due(row,now),null);
 }
});
test("Sequelize resolves nested assignment lookup",async t=>{
 let sql;
 t.mock.method(sequelize,"query",async value=>{sql=value;return [];});
 await ShiftAssignment.findAll(query(now));
 assert.match(sql,/INNER JOIN .events./);assert.doesNotMatch(sql,/password/i);
});
function setup(t){
 const row=sample(),seen=new Set();
 t.mock.method(ShiftAssignment,"findAll",async()=>[row]);
 t.mock.method(ShiftAssignment,"findByPk",async()=>row);
 t.mock.method(ShiftReminder,"findOne",async({where})=>seen.has(where.start_ms));
 t.mock.method(ShiftReminder,"create",async({start_ms})=>{
  if(seen.has(start_ms))throw Object.assign(Error(),{name:"SequelizeUniqueConstraintError"});
  seen.add(start_ms);
  return {destroy:async()=>seen.delete(start_ms),update:async()=>{}};
 });
 return row;
}
test("Preview never claims or sends. Concurrent runs and restarts share a claim",async t=>{
 const row=setup(t);
 let sent=0;
 const options={env,clock:()=>now,send:async()=>{sent++;return "sent";}};
 assert.equal((await run({...options,preview:true})).due,1);
 assert.equal(ShiftReminder.create.mock.callCount(),0);
 await run({...options,env:{SHIFT_EMAIL_MODE:"live"}});
 assert.equal(sent,0);
 await Promise.all([run(options),run(options)]);await run(options);assert.equal(sent,1);
 row.shift.start_time="10:00:00";await run({...options,clock:()=>now+3600000});assert.equal(sent,2);
});
test("Removal before dispatch suppresses reminder",async t=>{
 setup(t);ShiftAssignment.findByPk.mock.mockImplementation(async()=>null);
 const result=await run({env,clock:()=>now,send:async()=>{throw Error();}});
 assert.equal(result.skipped,1);
});
test("Ambiguous Gmail errors do not trigger repeat sends",async t=>{
 setup(t);
 const options={env,clock:()=>now,send:async()=>{throw Error();}};
 assert.equal((await run(options)).failed,1);
 assert.equal((await run(options)).previous,1);
});
test("Reminder has branded text, destination and no extra invitation",async()=>{
 const {shift,volunteer}=sample();
 const m=message(shift.event,shift,volunteer,"reminder");
 assert.match(m.html,/SHIFT REMINDER/);assert.match(m.text,/09:00/);
 assert.match(m.html,/Get directions/);
 let captured;
 const result=await deliver(shift.event,shift,volunteer,{SHIFT_EMAIL_MODE:"self",SHIFT_GMAIL_USER:"test@gmail.com",SHIFT_GMAIL_APP_PASSWORD:"fake"},
 {sendMail:async m=>{captured=m;return {accepted:[m.to]};}},"reminder");
 assert.equal(result,"self");assert.equal(captured.attachments.length,0);
 assert.equal(captured.to,"test@gmail.com");
});
