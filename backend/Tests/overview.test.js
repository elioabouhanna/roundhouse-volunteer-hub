"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const moment = require("moment-timezone");
const {build, overview} = require("../controllers/overview");
const {sequelize} = require("../models");

test("Six months include empty months across New Year and staffing covers every upcoming event", () => {
    const events = Array.from({length:5}, (_,i) => ({
        event_id:i+1, title:"Community garden", day:"2026-01-16",
        capacity:"3", assigned:"2", email:"private@example.invalid"
    }));
    const result = build([[{total:"153",active:"128"}],
        [{ym:"2026-01",hours:"204.50",participants:"12"}], events],
        moment.tz("2026-01-15","Asia/Beirut"));
    assert.deepEqual(result.monthly[0], {month:"2025-08", hours:0, people:0});
    assert.deepEqual(result.monthly[5], {month:"2026-01", hours:204.5, people:12});
    assert.deepEqual(result.next.map(e=>e.id), [1,2,3,4]);
    assert.deepEqual([result.events,result.assigned,result.capacity], [5,10,15]);
    assert.equal("email" in result.next[0], false);
});

function response(){
    return {code:200, set(){}, status(code){this.code=code;return this;}, json(body){this.body=body;}};
}

test("Overview rejects non-staff and incomplete sessions before querying", async t => {
    const query = t.mock.method(sequelize,"query", async()=>[]);
    for(const session of [undefined,{role:"volunteer",userId:1},{role:"staff"}]){
        const res=response();
        await overview({session},res);
        assert.equal(res.code,403);
    }
    assert.equal(query.mock.callCount(),0);
});

test("Staff overview binds Beirut dates and handles an empty schedule", async t => {
    const query=t.mock.method(sequelize,"query",async sql=>
        sql.includes("FROM volunteers") ? [{total:0,active:0}] : []);
    const res=response();
    await overview({session:{role:"staff",userId:1}},res);
    assert.equal(res.code,200);
    const {today,monthly,events,capacity}=res.body.data;
    assert.deepEqual([events,capacity],[0,0]);
    const binds=query.mock.calls.map(c=>c.arguments[1].bind);
    assert.deepEqual(binds,[{},{start:monthly[0].month+"-01",today},{today}]);
});
