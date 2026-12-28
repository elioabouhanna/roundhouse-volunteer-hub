"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {empty,generate,receipt,owned}=require("../scripts/demo");
const base=empty();
base.skills.push({skill_id:42,skill_name:"First Aid"});
base.volunteers.push({volunteer_id:50,email:"existing@example.invalid"});
const d=generate(base,1,"2026-12-28");
test("Demo counts, contacts, reused skills and existing records",()=>{
 assert.deepEqual(Object.values(d).map(rows=>rows.length),[150,19,25,75,500,100,345,210,12]);
 assert.equal(d.volunteers.filter(v=>v.status==="active").length,125);
 assert.equal(new Set(d.volunteers.map(v=>v.email)).size,150);
 assert.equal(d.volunteers[0].volunteer_id,51);
 assert.ok(d.volunteer_skills.some(r=>r.skill_id===42));
 assert.equal(new Set(d.events.map(e=>e.title)).size,25);
});
test("Only active volunteers fill shifts, hours match completed assignments",()=>{
 const seen=new Set();
 for(const s of d.shifts){
  const roster=d.shift_assignments.filter(r=>r.shift_id===s.shift_id);
  assert.ok(roster.length<=s.capacity);
  for(const r of roster){
   const id=s.event_id+"-"+r.volunteer_id;
   assert.ok(!seen.has(id));seen.add(id);
   assert.equal(d.volunteers.find(v=>v.volunteer_id===r.volunteer_id).status,"active");
  }
 }
 for(const h of d.volunteer_hours){
  const e=d.events[d.shifts[h.shift_id-1].event_id-1];
  assert.equal(e.status,"completed");assert.equal(e.event_date,h.hours_date);
  assert.ok(d.shift_assignments.some(r=>r.shift_id===h.shift_id&&r.volunteer_id===h.volunteer_id));
 }
});
test("Receipt excludes original data and refuses edits and external links",()=>{
 const m=receipt(d),all=structuredClone(d);
 all.volunteers.push(...base.volunteers);all.skills.push(...base.skills);
 assert.deepEqual(owned(all,m),d);
 all.volunteer_skills.push({volunteer_id:50,skill_id:43});
 assert.throws(()=>owned(all,m),/references/);
 all.volunteer_skills.pop();all.events[0].title="changed";
 assert.throws(()=>owned(all,m),/Edited/);
});
