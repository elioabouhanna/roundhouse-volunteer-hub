"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { Volunteer, Skill, VolunteerSkill } = require("../models");
const { getVolunteerDirectory } = require("../controllers/volunteerDirectoryController");

async function run(query) {
    const res = {
        set() {}, status(code) { this.code = code; return this; },
        json(body) { return {code:this.code, body}; }
    };
    return getVolunteerDirectory({query},res);
}

test("Directory rejects invalid filters and page sizes before querying", async () => {
    for (const query of [{limit:"100"},{page:"-1"},{search:["x"]},{status:"archived"},
        {account:"all"},{skill_id:"-1"},{sort:"random"},{unknown:"1"}]) {
        assert.equal((await run(query)).code,400);
    }
});

test("Directory rejects an unknown skill", async t => {
    t.mock.method(Skill,"findByPk",async()=>null);
    assert.equal((await run({skill_id:"3"})).code,400);
});

test("A skill without assignments returns a valid empty page", async t => {
    t.mock.method(Skill,"findByPk",async()=>({skill_id:1}));
    t.mock.method(VolunteerSkill,"findAll",async()=>[]);
    const result = await run({skill_id:"1",limit:"25"});
    assert.equal(result.body.pagination.page_size,25);
    assert.equal(result.body.pagination.total_records,0);
    assert.deepEqual(result.body.data,[]);
});

test("Directory clamps pages, keeps every skill and omits account secrets", async t => {
    t.mock.method(Skill,"findByPk",async()=>({skill_id:1}));
    t.mock.method(VolunteerSkill,"findAll",async()=>[{volunteer_id:5}]);
    t.mock.method(Volunteer,"count",async()=>11);
    const calls = [];
    t.mock.method(Volunteer,"findAll",async options=>{
        calls.push(options);
        return [{volunteer_id:5,account:{account_id:4,password_hash:"private"},
            skills:[{skill_id:1,skill_name:"Music"},{skill_id:2,skill_name:"Art"}]}];
    });
    const {body} = await run({skill_id:"1",page:"9",sort:"newest"});
    assert.equal(calls[0].offset,10);
    assert.equal(calls[0].limit,10);
    assert.equal(body.pagination.current_page,2);
    assert.equal(body.pagination.has_next,false);
    assert.equal(body.data[0].has_account,true);
    assert.deepEqual(body.data[0].skills.map(s=>s.skill_name),["Art","Music"]);
    assert.ok(!JSON.stringify(body).includes("private"));
});
