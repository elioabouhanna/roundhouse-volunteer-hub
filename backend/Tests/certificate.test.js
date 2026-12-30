"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {summary,download}=require("../controllers/certificate");
const {Volunteer,VolunteerHour}=require("../models");
const profile={first_name:"Élio",last_name:"Hanna"};
const row=(hours,hours_date="2026-01-01")=>({hours_date,hours});
const session={role:"volunteer",volunteerId:42};
function response(){
    return {set(k,v){this[k]=v;return this;},status(n){this.code=n;return this;},json(v){this.body=v;},attachment(v){this.file=v;return this;},send(v){this.pdf=v;}};
}
test("Certificate sums decimals, counts unique days and skips future and zero entries",()=>{
    assert.deepEqual(summary(profile,[row("0.10"),row("0.20"),row(2,"2025-12-01"),row(1,"2027-01-01"),row(0,"2026-01-04")],"2026-01-05"),
        {name:"Élio Hanna",days:2,first:"2025-12-01",last:"2026-01-01",hours:2.3,issued:"2026-01-05"});
});
test("No certificate for staff or missing volunteer ID",async()=>{
    for(const session of [{role:"staff",volunteerId:42},{role:"volunteer"},null]){
        const res=response();await download({session},res);assert.equal(res.code,403);
    }
});
test("Inactive profile cannot receive a certificate",async t=>{
    t.mock.method(Volunteer,"findOne",async()=>null);
    const res=response();await download({session},res);assert.equal(res.code,403);
});
test("No certificate before first recorded hour",async t=>{
    t.mock.method(Volunteer,"findOne",async()=>profile);
    t.mock.method(VolunteerHour,"findAll",async()=>[]);
    const res=response();await download({session},res);assert.equal(res.code,409);
});
test("Session scopes both queries and manual hours generate a private PDF",async t=>{
    const a=t.mock.method(Volunteer,"findOne",async()=>profile);
    const b=t.mock.method(VolunteerHour,"findAll",async()=>[row(2,"2020-01-01")]);
    const res=response();await download({session,query:{volunteerId:99}},res);
    assert.deepEqual(a.mock.calls[0].arguments[0].where,{volunteer_id:42,status:"active"});
    assert.deepEqual(b.mock.calls[0].arguments[0].where,{volunteer_id:42});
    assert.match(res["Cache-Control"],/no-store/);
    assert.match(res.file,/\.pdf$/);
    assert.equal(res.pdf.subarray(0,5).toString(),"%PDF-");
    assert.equal(res.pdf.toString("latin1").match(/\/Type \/Page\b/g).length,1);
});
