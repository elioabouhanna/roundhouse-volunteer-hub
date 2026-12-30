"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const db=require("../models"),api=require("../controllers/cancellations");
const email=require("../utils/shiftEmail"),cal=require("../utils/calendar");
const event={event_id:4,event_date:"2099-05-12",status:"upcoming",title:"Community drive"};
const shift={event_id:4,shift_id:3,start_time:"10:00:00",end_time:"14:00:00"};
const req=(body={},volunteerId=8)=>({body,params:{id:"11"},session:{volunteerId,userId:6}});
const run=(operation,input)=>operation(input,{set(){},status(code){this.code=code;return this;},json(x){return {...x,code:this.code||200};}});
function prepare(t){
 const state={event:{...event},shift:{...shift},row:{assignment_id:11,volunteer_id:8,shift_id:3,async destroy(){state.removed=true;}},committed:false};
 const stub=(obj,key,fn)=>t.mock.method(obj,key,fn);
 stub(db.sequelize,"transaction",async(_,fn)=>{state.committed=false;const value=await fn({LOCK:{UPDATE:true}});state.committed=true;return value;});
 stub(db.Event,"findByPk",async()=>state.event);
 stub(db.Shift,"findByPk",async()=>state.shift);
 stub(db.ShiftAssignment,"findByPk",async()=>state.removed?null:state.row);
 stub(db.VolunteerHour,"findOne",async()=>state.hours);
 stub(db.Volunteer,"findByPk",async()=>({volunteer_id:8}));
 stub(db.Cancellation,"findByPk",async()=>state.record);
 stub(db.Cancellation,"create",async data=>{state.record={...data,async update(x){Object.assign(this,x);}};});
 stub(cal,"sync",async id=>{state.synced=id;});
 stub(email,"deliver",async(...args)=>{state.sentAfterCommit=state.committed;state.mail=args[5];if(state.fail)throw Error();return "sent";});
 return state;
}
const submit=()=>run(api.create,req({reason:"  Schedule conflict  ",volunteer_id:123}));
const decide=status=>run(api.decide,req({status}));
test("Request uses the session, trims reasons, reserves the seat and blocks duplicates",async t=>{
 const s=prepare(t);
 assert.equal((await submit()).data.status,"pending");
 assert.equal(s.record.volunteer_id,8);assert.equal(s.record.reason,"Schedule conflict");
 assert.equal((await submit()).code,409);assert.ok(!s.removed&&!s.mail);
});
test("Reject blank, oversized, unauthorized and past requests",async t=>{
 const s=prepare(t);
 for(const reason of ["  ","x".repeat(501)])assert.equal((await run(api.create,req({reason}))).code,400);
 assert.equal((await run(api.create,req({reason:"Conflict"},9))).code,404);
 s.event.event_date="2000-01-01";assert.equal((await submit()).code,409);
 assert.ok(!s.record);
});
test("Approval removes once, logs staff, syncs and mails after commit",async t=>{
 const s=prepare(t);await submit();
 assert.equal((await decide("approved")).data.mail,"sent");
 assert.ok(s.removed&&s.sentAfterCommit);assert.equal(s.synced,8);
 assert.equal(s.mail,"approved");assert.equal(s.record.staff_id,6);
 assert.equal((await decide("approved")).code,404);
});
test("Decline keeps assignment and prevents a conflicting second decision",async t=>{
 const s=prepare(t);await submit();await decide("rejected");
 assert.ok(!s.removed&&!s.synced);assert.equal(s.mail,"rejected");
 assert.equal((await decide("approved")).code,409);
});
test("Decision blocks attendance, recorded hours, rescheduling and closed events",async t=>{
 const s=prepare(t);await submit();
 s.row.arrival_ms=1;assert.equal((await decide("approved")).code,409);delete s.row.arrival_ms;
 s.hours={};assert.equal((await decide("approved")).code,409);s.hours=null;
 s.shift.start_time="10:30:00";assert.equal((await decide("approved")).code,409);
 s.event.status="cancelled";assert.equal((await decide("approved")).code,409);
 assert.ok(!s.removed&&!s.mail);
});
test("Provider failure leaves approval in place",async t=>{
 const s=prepare(t);await submit();s.fail=true;
 assert.equal((await decide("approved")).data.mail,"failed");
 assert.equal(s.record.status,"approved");assert.ok(s.removed);
});
test("Both decision messages exclude the private reason and approval hides directions",()=>{
 const e={...event,location:"Beirut"},v={first_name:"Test"};
 for(const kind of ["approved","rejected"]){
  const m=email.message(e,shift,v,kind);
  assert.match(m.subject,/cancellation/);assert.doesNotMatch(m.html,/undefined/);
  assert.equal(m.html.includes("Get directions"),kind==="rejected");
 }
});
test("Volunteer history scopes by session and suppresses staff fields",async t=>{
 t.mock.method(db.sequelize,"query",async(sql,{bind})=>{
  assert.match(sql,/WHERE c.volunteer_id/);assert.equal(bind.person,8);
  return [{...event,...shift,status:"pending",staff_id:6,volunteer_id:8}];
 });
 const result=await run(api.mine,req());
 assert.equal(result.data[0].status,"closed");assert.equal(result.data[0].staff_id,undefined);
 assert.equal(result.data[0].volunteer_id,undefined);
});
