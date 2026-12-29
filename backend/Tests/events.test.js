"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const db=require("../models");
const controller=require("../controllers/eventController");
const event={title:"Food drive",event_date:"2027-03-01",status:"upcoming",event_id:1};
const shift={shift_id:1,start_time:"08:00",end_time:"10:00",capacity:1};
async function call(method,body={},params={eventId:"1",shiftId:"1"}) {
    const res={set(){},status(code){this.code=code;return this;},json(body){return {code:this.code,body};}};
    return controller[method]({body,params},res);
}
function mock(t,options={}) {
    t.mock.method(db.VolunteerHour,"findOne",async()=>options.linked||null);
    t.mock.method(db.WeeklyWindow,"findAll",async()=>[]);
    t.mock.method(db.DayOff,"findAll",async()=>options.days||[]);
    const transaction={LOCK:{UPDATE:"UPDATE"}};
    const obj=source=>({...source,update:async()=>{},getShifts:async()=>[shift]});
    t.mock.method(db.sequelize,"transaction",async (config,fn)=>fn(transaction));
    t.mock.method(db.Event,"findByPk",async()=>obj({...event,status:options.status||event.status}));
    t.mock.method(db.Shift,"findOne",async()=>obj(shift));
    t.mock.method(db.ShiftAssignment,"findAll",async()=>options.assignments||[]);
    t.mock.method(db.Volunteer,"findByPk",async()=>({status:options.inactive?"inactive":"active"}));
    t.mock.method(db.Volunteer,"findAll",async()=>[{status:"active"}]);
    t.mock.method(db.sequelize,"query",async()=>options.overlap?[{}]:[]);
    t.mock.method(db.ShiftAssignment,"create",async values=>values);
    t.mock.method(db.ShiftAssignment,"destroy",async()=>1);
}
test("Event validation rejects impossible dates, unknown statuses and blank titles",async()=>{
    for(const invalid of [{event_date:"2027-02-29"},{status:"open"},{title:" "}])
        assert.equal((await call("create",{...event,...invalid})).code,400);
});
test("Shift requires valid increasing times and integer capacity",async t=>{
    mock(t);
    for(const invalid of [{start_time:"11:00"},{end_time:"24:00"},{capacity:0},{capacity:1.5}])
        assert.equal((await call("addShift",{...shift,...invalid})).code,400);
});
test("Reject reducing capacity below the roster size",async t=>{
    mock(t,{assignments:[{volunteer_id:1},{volunteer_id:2}]});
    assert.equal((await call("editShift",shift)).code,409);
});
for(const [label,options] of Object.entries({
    inactive:{inactive:true},completed:{status:"completed"},cancelled:{status:"cancelled"},
    duplicate:{assignments:[{volunteer_id:1}]},full:{assignments:[{volunteer_id:2}]},overlap:{overlap:true}
})) test("Assignment blocked for "+label,async t=>{
    mock(t,options);
    assert.equal((await call("assign",{volunteer_id:1})).code,409);
});
test("An active volunteer can take the last place and be removed",async t=>{
    mock(t);
    assert.equal((await call("assign",{volunteer_id:1})).code,201);
    assert.equal((await call("remove",{},{eventId:"1",shiftId:"1",volunteerId:"1"})).code,200);
});
test("Rescheduling cannot introduce a conflict",async t=>{
    mock(t,{assignments:[{volunteer_id:1}],overlap:true});
    assert.equal((await call("edit",{...event,event_date:"2027-03-02"})).code,409);
    assert.equal((await call("editShift",{...shift,start_time:"07:30"})).code,409);
});
test("Recorded hours protect the roster, time and event date",async t=>{
    mock(t,{linked:true});
    assert.equal((await call("remove",{},{eventId:"1",shiftId:"1",volunteerId:"1"})).code,409);
    assert.equal((await call("edit",{...event,status:"cancelled"})).code,409);
    assert.equal((await call("editShift",{...shift,start_time:"07:30"})).code,409);
    assert.equal((await call("edit",{...event,event_date:"2027-03-02"})).code,409);
});
test("A day off blocks a direct assignment before insert",async t=>{
    mock(t,{days:[{off_date:event.event_date}]});
    const result=await call("assign",{volunteer_id:1});
    assert.equal(result.code,409);
    assert.equal(db.ShiftAssignment.create.mock.callCount(),0);
});
test("Transport failure after commit leaves the assignment successful",async t=>{
 mock(t);
 let committed=false;
 t.mock.method(db.sequelize,"transaction",async(_,fn)=>{
  const result=await fn({LOCK:{UPDATE:"UPDATE"}});
  committed=true;
  return result;
 });
 t.mock.method(require("../utils/shiftEmail"),"deliver",async()=>{assert.ok(committed);return "failed";});
 const result=await call("assign",{volunteer_id:1});
 assert.equal(result.code,201);
 assert.equal(result.body.data.mail.failed,1);
});
