"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const db=require("../models");
const {getAllSkills,renameSkill,deleteSkill}=require("../controllers/skillController");
async function call(handler,body={},id="8"){
    const res={status(code){this.code=code;return this;},json(body){this.body=body;}};
    await handler({params:{id},body},res);
    return res;
}
function setup(t,links={}){
    const transaction={LOCK:{UPDATE:"UPDATE"}};
    const skill={skill_name:"First Aid",update:t.mock.fn(),destroy:t.mock.fn()};
    t.mock.method(db.sequelize,"transaction",async fn=>fn(transaction));
    t.mock.method(db.Skill,"findByPk",async(id,options)=>{
        assert.equal(options.transaction,transaction);
        assert.equal(options.lock,"UPDATE");
        return links.missing?null:skill;
    });
    t.mock.method(db.Skill,"findOne",async()=>links.duplicate);
    for(const name of ["VolunteerSkill","ShiftSkill"]){
        t.mock.method(db[name],"findOne",async options=>{
            assert.equal(options.transaction,transaction);
            assert.equal(options.where.skill_id,8);
            return links[name];
        });
    }
    return skill;
}
test("Catalogue builds independent volunteer and shift counts",async t=>{
    const query=t.mock.method(db.sequelize,"query",async()=>[]);
    assert.equal((await call(getAllSkills)).code,200);
    const sql=query.mock.calls[0].arguments[0];
    assert.match(sql,/FROM `skills` AS `Skill`/);
    assert.match(sql,/COUNT\(DISTINCT v.volunteer_id\)/);
    assert.match(sql,/FROM shift_skills/);
});
test("Rename normalizes whitespace and only changes the name",async t=>{
    const skill=setup(t);
    assert.equal((await call(renameSkill,{skill_name:"  Medical   Support "})).code,200);
    assert.deepEqual(skill.update.mock.calls[0].arguments[0],{skill_name:"Medical Support"});
    assert.equal(skill.destroy.mock.callCount(),0);
});
test("Blank, duplicate and stale names cannot overwrite a skill",async t=>{
    const skill=setup(t,{duplicate:true});
    assert.equal((await call(renameSkill,{skill_name:" "})).code,400);
    assert.equal((await call(renameSkill,{skill_name:"Training"})).code,409);
    assert.equal((await call(deleteSkill,{original_name:"Training"})).code,409);
    assert.equal(skill.update.mock.callCount()+skill.destroy.mock.callCount(),0);
});
for(const model of ["VolunteerSkill","ShiftSkill"])test("Deletion blocked by "+model,async t=>{
    const skill=setup(t,{[model]:true});
    assert.equal((await call(deleteSkill)).code,409);
    assert.equal(skill.destroy.mock.callCount(),0);
});
test("Deletion accepts only valid existing unused skills",async t=>{
    const skill=setup(t);
    assert.equal((await call(deleteSkill,{},"8x")).code,400);
    assert.equal((await call(deleteSkill,{original_name:"First Aid"})).code,200);
    assert.equal(skill.destroy.mock.callCount(),1);
});
test("Missing skill returns 404",async t=>{
    setup(t,{missing:true});
    assert.equal((await call(deleteSkill)).code,404);
});
