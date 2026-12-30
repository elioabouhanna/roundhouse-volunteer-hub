"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {Announcement}=require("../models"),controller=require("../controllers/announcementController");
function call(method,body,id="1"){
    return controller[method]({params:{id},body,session:{userId:2}},{status(code){return {json:()=>code};}});
}
test("Pinned first, newest within each group",async t=>{
    const read=t.mock.method(Announcement,"findAll",async()=>[]);
    assert.equal(await call("list"),200);
    const args=read.mock.calls[0].arguments[0];
    assert.ok(args.attributes.includes("pinned"));
    assert.deepEqual(args.order,[["pinned","DESC"],["created_at","DESC"],["announcement_id","DESC"]]);
});
test("Pin and unpin only change the flag and leave the inbox timestamp intact",async t=>{
    const update=t.mock.fn(async()=>{});
    t.mock.method(Announcement,"findByPk",async()=>({update}));
    for(const pinned of [true,false]){
        assert.equal(await call("pin",{pinned,title:"ignored"}),200);
        assert.deepEqual(update.mock.calls.at(-1).arguments,[{pinned},{silent:true}]);
    }
});
test("Reject missing records and invalid pin values",async t=>{
    t.mock.method(Announcement,"findByPk",async()=>null);
    assert.equal(await call("pin",{pinned:true}),404);
    for(const pinned of [null,1,"false",undefined])assert.equal(await call("pin",{pinned}),400);
});
test("Publish a pinned announcement",async t=>{
    const create=t.mock.method(Announcement,"create",async()=>{});
    assert.equal(await call("create",{title:"Reminder",message:"Today",pinned:true}),201);
    assert.equal(create.mock.calls[0].arguments[0].pinned,true);
});
test("Migration defaults existing posts to unpinned and can be retried",async()=>{
    const m=require("../migrations/20261230000100-pin-announcements");
    const schema={};
    const q={describeTable:async()=>schema,addColumn:async(t,k,v)=>{assert.equal(t,"announcements");assert.ok(!schema[k]);schema[k]=v;},removeColumn:async(t,k)=>delete schema[k]};
    await m.up(q,{BOOLEAN:1});await m.up(q,{BOOLEAN:1});
    assert.equal(schema.pinned.defaultValue,false);await m.down(q);assert.ok(!schema.pinned);
});
