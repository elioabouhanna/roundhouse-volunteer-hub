"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const db=require("../models");
const {me}=require("../controllers/portalController");
const session={role:"volunteer",volunteerId:7,userId:4};
function run(auth=session){
    const res={set(){},status(code){this.code=code;return this;},json(body){return {code:this.code||200,...body};}};
    return me({session:auth,query:{volunteer_id:8},params:{id:8}},res);
}
test("Staff and sessions without volunteer identity cannot read portal data",async()=>{
    for(const auth of [{role:"staff",volunteerId:7},{role:"volunteer"},null])
        assert.equal((await run(auth)).code,403);
});
test("Inactive or missing profiles cannot load history",async t=>{
    t.mock.method(db.Volunteer,"findOne",async()=>null);
    assert.equal((await run()).code,403);
});
test("Portal ignores URL IDs and scopes all queries to signed-in volunteer",async t=>{
    const profile=t.mock.method(db.Volunteer,"findOne",async()=>({first_name:"Alex"}));
    const shifts=t.mock.method(db.ShiftAssignment,"findAll",async()=>[{shift:{event:{title:"Food"}}}]);
    const hours=t.mock.method(db.VolunteerHour,"findAll",async()=>[{hours:"1.50",shift:null}]);
    const result=await run();
    assert.equal(result.data.shifts[0].event.title,"Food");
    assert.equal(result.data.hours[0].shift,null);
    for(const method of [profile,shifts,hours]){
        const query=method.mock.calls[0].arguments[0];
        assert.equal(query.where.volunteer_id,7);
        assert.ok(!query.attributes.includes("password_hash"));
    }
    assert.equal(profile.mock.calls[0].arguments[0].where.status,"active");
});
test("Sequelize resolves the portal associations without loading account credentials",async t=>{
    const sql=[];
    t.mock.method(db.sequelize,"query",async statement=>{
        sql.push(statement);
        return sql.length===1?db.Volunteer.build({first_name:"Alex"}):[];
    });
    const result=await run();
    assert.equal(result.code,200);
    assert.equal(sql.length,3);
    for(const statement of sql){
        assert.doesNotMatch(statement,/password_hash|volunteer_accounts/i);
        assert.match(statement,/`volunteer_id` = 7/);
    }
});
