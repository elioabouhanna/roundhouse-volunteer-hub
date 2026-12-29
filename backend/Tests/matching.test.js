"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {validate,availability,rank}=require("../utils/matching");
const db=require("../models"),matching=require("../controllers/matchingController");
const migration=require("../migrations/20261229000100-add-scheduling-preferences");
const weekly=[{weekday:1,start_time:"08:00",end_time:"12:00"}],date="2027-01-04";
const target={skill_id:1,skill_name:"First Aid"},shift={start_time:"08:00:00",end_time:"12:00:00"};
const person={weekly,dates:[],volunteer_id:7,first_name:"Alex",last_name:"Test",status:"active",skills:[target],load:0,experience:3};
function run(fn,request={}){
    const response={set(){},status(code){this.code=code;return this;},json(body){return {code:this.code||200,body};}};
    return fn({session:{volunteerId:7},params:{eventId:1,shiftId:2},...request},response);
}
test("Weekly hours require a valid weekday and increasing times",()=>{
 for(const w of [{weekday:0},{weekday:8},{end_time:"08:00"},{start_time:"7:00"},{end_time:"25:00"}])
  assert.throws(()=>validate({weekly:[{...weekly[0],...w}],dates:[]}));
 assert.throws(()=>validate({weekly:weekly.concat(weekly),dates:[]}));
});
test("Date validation handles leap days and rejects duplicates",()=>{
 assert.deepEqual(validate({weekly,dates:["2028-02-29"]}).dates,["2028-02-29"]);
 for(const dates of [["2027-02-29"],[date,date],null,["2027-04-31"]])assert.throws(()=>validate({weekly,dates}));
});
test("Exact time boundaries work and an exception overrides weekly availability",()=>{
 assert.equal(availability(person,date,shift),"Available");
 assert.equal(availability({...person,dates:[date]},date,shift),"Day off");
 assert.equal(availability(person,date,{...shift,end_time:"12:01"}),"Outside hours");
 assert.equal(availability(person,"2027-01-03",shift),"Outside hours");
 assert.equal(availability({...person,weekly:[]},date,shift),"Unknown");
});
test("Exclude conflicts, existing assignments, inactive and unavailable people",()=>{
 const list=[{status:"inactive"},{conflict:true},{assigned:true},{dates:[date]},{weekly:[{...weekly[0],weekday:3}]}];
 assert.deepEqual(rank(list.map(x=>({...person,...x})),[target],date,shift),[]);
});
test("Scoring and no-skill normalisation",()=>{
 const candidate=changes=>({...person,...changes});
 const value=(changes,skills=[target])=>rank([candidate(changes)],skills,date,shift)[0].score;
 assert.equal(value({}),100);
 assert.equal(value({skills:[]}),50);
 assert.equal(value({load:6,experience:0,weekly:[]}),50);
 assert.equal(value({experience:0},[]),60);
 assert.equal(value({weekly:[]}),80);
 assert.equal(value({},[target,{skill_id:2}]),75);
});
test("Equal scores have stable tie breaks",()=>{
 assert.deepEqual(rank([person,{...person,volunteer_id:2}],[target],date,shift).map(x=>x.volunteer_id),[2,7]);
});
test("Saving availability ignores forged profile IDs and writes both sets in one transaction",async t=>{
 const tx={LOCK:{UPDATE:"UPDATE"}},writes=[];
 t.mock.method(db.sequelize,"transaction",async cb=>cb(tx));
 t.mock.method(db.Volunteer,"findByPk",async n=>{assert.equal(n,7);return person;});
 for(const m of [db.WeeklyWindow,db.DayOff]){
  t.mock.method(m,"destroy",async o=>{assert.equal(o.where.volunteer_id,7);assert.equal(o.transaction,tx);});
  t.mock.method(m,"bulkCreate",async (rows,o)=>{assert.equal(o.transaction,tx);writes.push(...rows);});
 }
 assert.equal((await run(matching.save,{body:{weekly,dates:[date],volunteer_id:55}})).code,200);
 assert.deepEqual(writes.map(r=>r.volunteer_id),[7,7]);
});
test("Skill replacement validates IDs before modifying rows",async t=>{
 const remove=t.mock.method(db.ShiftSkill,"destroy",async()=>{});
 t.mock.method(db.Skill,"count",async()=>0);
 for(const ids of [[1,1],["2"],[0],[999]])await assert.rejects(matching.setSkills(1,ids,{}));
 assert.equal(remove.mock.callCount(),0);
 await matching.setSkills(1,[],{});assert.equal(remove.mock.callCount(),1);
});
test("Shortlist filters overlap and accounts for seven-day workload",async t=>{
 const current={...shift,event:{event_date:date,status:"upcoming"},targetSkills:[target],capacity:3};
 t.mock.method(db.Shift,"findOne",async()=>current);
 t.mock.method(db.Volunteer,"findAll",async()=>[7,8].map(volunteer_id=>({...person,volunteer_id,volunteer_availability:weekly,volunteer_unavailability:[]})));
 t.mock.method(db.sequelize,"query",async sql=>sql.includes("COUNT")?[{volunteer_id:7,total:3}]:
 [7,8].map(volunteer_id=>({volunteer_id,event_date:date,shift_id:9,start_time:volunteer_id===7?"12:00:00":"11:59:00",end_time:"14:00:00"})));
 const result=await run(matching.suggestions);
 assert.deepEqual(result.body.data.people.map(p=>p.score),[98]);
 current.event.status="cancelled";assert.equal((await run(matching.suggestions)).code,409);
});
test("Sequelize builds the shift and skill join and limits volunteer fields",async t=>{
 const seen=[];
 t.mock.method(db.sequelize,"query",async sql=>{
  seen.push(sql);
  if(sql.includes("AS `Shift`"))return Object.assign(db.Shift.build({...shift,capacity:5}),{event:{status:"upcoming",event_date:date},targetSkills:[]});
  return [];
 });
 assert.equal((await run(matching.suggestions)).code,200);
 assert.ok(seen[0].includes("shift_skills"));
 assert.ok(seen.some(q=>q.includes("volunteer_skills")));
 assert.ok(seen.every(q=>!q.includes("password_hash")));
});
test("Migration unwinds only newly created tables on partial DDL failure",async()=>{
 const deleted=[];
 await assert.rejects(migration.up({showAllTables:async()=>[],createTable:async name=>{if(name==="shift_skills")throw Error("DDL");},
 dropTable:async name=>deleted.push(name)},db.Sequelize));
 assert.deepEqual(deleted,["volunteer_unavailability","volunteer_availability"]);
});
test("Shortlist binds dates and skills before MySQL execution",async t=>{
 const s=db.sequelize,queries=[];
 t.mock.method(db.Shift,"findOne",async()=>({...shift,capacity:7,event:{event_date:date,status:"upcoming"},targetSkills:[target]}));
 t.mock.method(db.Volunteer,"findAll",async()=>[]);
 t.mock.method(s.connectionManager,"getConnection",async()=>({}));
 t.mock.method(s.connectionManager,"releaseConnection",async()=>{});
 t.mock.method(s.dialect.Query.prototype,"run",async sql=>{queries.push(sql);return [];});
 assert.equal((await run(matching.suggestions)).code,200);
 assert.equal(queries.length,2);
 assert.ok(queries.every(sql=>sql.includes(date)&&!/:date|:ids/.test(sql)));
});
