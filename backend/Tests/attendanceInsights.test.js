"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const db=require("../models"),api=require("../controllers/attendanceInsights");
const row={day:"2026-01-10",status:"completed",start_time:"09:00:00",end_time:"11:00:00"};
const start=Date.parse("2026-01-10T07:00:00Z"),after=start+7200000;
test("Missing attendance evidence does not create absences or percentages",()=>{
 const x=api.summarize([row,{...row,status:"cancelled"},{...row,status:"upcoming"}],after);
 assert.equal(x.unknown,1);assert.equal(x.attendance,null);assert.equal(x.punctuality,null);
 assert.equal(api.summarize([row],after-1).unknown,0);
});
test("Check-in and hours count once. Confirmed absences count only toward attendance",()=>{
 const records=[{...row,arrival_ms:start+59999,logged:1},{...row,arrival_ms:start+60000,departure_ms:after},
 {...row,logged:1},{...row,absent_at:new Date()},row];
 assert.deepEqual(api.summarize(records,after),{present:3,absent:1,onTime:1,late:1,unknown:1,missingCheckout:1,attendance:75,punctuality:50});
});
test("Summer Beirut start is UTC+3 for this date",()=>{
 const x=api.summarize([{...row,day:"2026-07-10",arrival_ms:Date.parse("2026-07-10T06:01Z")}],Date.parse("2026-07-11"));
 assert.equal(x.late,1);
});
const invoke=(fn,req)=>fn(req,{set(){},status(code){this.code=code;return this;},json(body){return {...body,code:this.code||200};}});
test("Personal analytics scope to session and validate period",async t=>{
 const req={session:{role:"volunteer",volunteerId:8},query:{days:"30",volunteer_id:7}};
 t.mock.method(db.sequelize,"query",async(sql,{bind})=>{assert.equal(bind.person,8);assert.ok(bind.since);return [];});
 assert.equal((await invoke(api.mine,req)).code,200);
 req.query.days="invalid";assert.equal((await invoke(api.mine,req)).code,400);
 assert.equal((await invoke(api.mine,{query:{}})).code,403);
});
function fixture(t){
 const assignment={shift_id:2,volunteer_id:3,async update(values){Object.assign(this,values);}};
 const event={event_id:1,event_date:row.day,status:"completed"};
 t.mock.method(db.sequelize,"transaction",async(_,fn)=>fn({LOCK:{UPDATE:true}}));
 t.mock.method(db.ShiftAssignment,"findByPk",async()=>assignment);
 t.mock.method(db.Shift,"findByPk",async()=>({event_id:1,shift_id:2,end_time:row.end_time}));
 t.mock.method(db.Event,"findByPk",async()=>event);
 t.mock.method(db.VolunteerHour,"findOne",async()=>assignment.hours);
 const mark=(absent,role="staff")=>invoke(api.mark,{session:{role,userId:4},params:{id:"9"},body:{absent}});
 return {assignment,event,mark};
}
test("Staff can mark and undo a confirmed absence once",async t=>{
 const {assignment,mark}=fixture(t);
 assert.equal((await mark(true,"volunteer")).code,403);
 assert.equal((await mark(true)).code,200);assert.equal(assignment.absent_by,4);
 assert.equal((await mark(true)).code,409);
 assert.equal((await mark(false)).code,200);assert.equal(assignment.absent_at,null);
});
test("Prevent absence conflicts with active shifts, timestamps or existing hours",async t=>{
 const {assignment,event,mark}=fixture(t);
 event.status="upcoming";assert.equal((await mark(true)).code,409);
 event.status="completed";assignment.arrival_ms=start;assert.equal((await mark(true)).code,409);
 assignment.arrival_ms=null;assignment.hours={hours:1};assert.equal((await mark(true)).code,409);
});
