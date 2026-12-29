"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {message,deliver}=require("../utils/shiftEmail");
const e={title:"Volunteers",location:"Beirut & coast",event_date:"2027-01-15"};
const s={start_time:"09:00:00",end_time:"12:00:00"};
const v={email:"demo@example.org",first_name:"Test"};
test("Calendar link handles Beirut offsets and maps encodes venue",()=>{
 const m=message(e,s,v);
 assert.match(m.text,/070000Z%2F20270115T100000Z/);
 assert.match(m.text,/Beirut%20%26%20coast/);
 assert.match(message({...e,event_date:"2027-07-15"},s,v).text,/060000Z%2F20270715T090000Z/);
});
test("Preview, self, live and demo exclusions use no real mail in tests",async()=>{
 const env={SHIFT_GMAIL_USER:"sample@gmail.com",SHIFT_GMAIL_APP_PASSWORD:"fake"};
 const sent=[],smtp={sendMail:async m=>{sent.push(m.to);return {accepted:[m.to]};}};
 const run=(mode,p=v)=>deliver(e,s,p,{...env,SHIFT_EMAIL_MODE:mode},smtp);
 assert.equal(await run("preview"),"preview");
 assert.equal(await run("live",{email:"rh9-001@example.invalid"}),"skipped");
 assert.equal(await run("self"),"self");
 assert.equal(await run("live"),"sent");
 assert.deepEqual(sent,[env.SHIFT_GMAIL_USER,v.email]);
 assert.equal(await deliver(e,s,v,{...env,SHIFT_EMAIL_MODE:"live"},{sendMail:async()=>{throw Error();}}),"failed");
});
test("ICS escapes punctuation, folds Unicode lines and preserves Beirut time",()=>{
 const {ics}=message({...e,title:"One, two; "+ "é".repeat(100)},s,v);
 assert.ok(ics.split("\r\n").every(line=>Buffer.byteLength(line)<=75));
 assert.ok(ics.includes("SUMMARY:One\\, two\\; "));
 assert.ok(ics.includes("DTSTART:20270115T070000Z"));
});
test("Cancellation and removal suppress calendar actions",async()=>{
 for(const kind of ["cancelled","removed"]){
  assert.doesNotMatch(message(e,s,v,kind).text,/calendar.google.com|maps\/dir/);
  assert.equal(await deliver(e,s,v,{NODE_ENV:"test",SHIFT_EMAIL_MODE:"live"},null,kind),"preview");
 }
});
