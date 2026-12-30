"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {plan,csv,get}=require("../controllers/reports");
const {sequelize}=require("../models");
const now=Date.parse("2026-12-29T22:15Z");
test("Staff reports validate kind, format and real inclusive dates",()=>{
 for(const q of [{kind:"constructor"},{kind:"hours",format:"html"},{kind:"events",from:"2026-02-29"},{kind:"hours",from:["2026-01-01"]},{kind:"hours",from:"2026-01-02",to:"2026-01-01"}])assert.equal(plan(q,now),null);
 const p=plan({kind:"hours",from:"2026-01-01",to:"2026-12-30"},now);
 assert.deepEqual(p.bind,{today:"2026-12-30",from:"2026-01-01",to:"2026-12-30"});
 assert.ok(!p.sql.includes("2026"));
});
test("Staffing aggregates each shift capacity once",()=>{
 const p=plan({kind:"events"},now);
 assert.match(p.sql,/COUNT\(\*\) AS n FROM shift_assignments GROUP BY shift_id/);
 assert.deepEqual(p.def.row({title:"Drive",day:"2026-12-30",status:"upcoming",shifts:2,assigned:"5",capacity:"6"}),["Drive","2026-12-30","upcoming",2,5,6]);
});
test("Attendance export distinguishes unverified, present and absent and excludes unfinished shifts",()=>{
 const {row}=plan({kind:"attendance"},now).def;
 const r={title:"Drive",status:"completed",day:"2026-12-28",start_time:"09:00:00",end_time:"11:00:00",first_name:"Elio",last_name:"Hanna"};
 assert.equal(row(r,now)[4],"Unverified");
 assert.deepEqual(row({...r,logged:1},now).slice(-2),["Present","—"]);
 assert.equal(row({...r,absent_at:new Date()},now)[4],"Absent");
 assert.equal(row({...r,day:"2026-12-30"},now),null);
});
test("CSV escapes quotes, commas and spreadsheet formulas",()=>{
 const data=csv({columns:["Name","Hours"],rows:[[' =A2,"test"',2]]});
 assert.ok(data.startsWith("\ufeff"));
 assert.ok(data.includes('"\' =A2,""test""",2'));
});
function reply(){return {set(){},status(n){this.code=n;return this;},json(data){this.body=data;},attachment(n){this.file=n;return this;},send(data){this.body=data;}};}
test("Volunteers cannot export staff records",async()=>{
 const r=reply();await get({session:{role:"volunteer",userId:1}},r);assert.equal(r.code,403);
});
test("Preview limits rows, full CSV and PDF include later records",async t=>{
 t.mock.method(sequelize,"query",async()=>Array.from({length:42},(_,i)=>({first_name:"Maya",last_name:"Khoury "+i,days:1,manual:"2",linked:0,total:"2"})));
 const run=async format=>{const r=reply();await get({query:{kind:"hours",format},session:{role:"staff",userId:1}},r);return r.body;};
 const preview=await run("preview");
 assert.equal(preview.count,42);assert.equal(preview.rows.length,10);
 assert.match(await run("csv"),/Khoury 41/);
 const pdf=await run("pdf");assert.ok(pdf.toString("latin1").match(/\/Type \/Page\b/g).length>1);
});
