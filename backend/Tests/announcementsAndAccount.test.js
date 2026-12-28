"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),bcrypt=require("bcrypt");
const db=require("../models"),posts=require("../controllers/announcementController");
const staff=require("../controllers/staffAccountController");
const {createPasswordFingerprint}=require("../utils/passwordFingerprint");
const {requireStaff}=require("../middleware/authMiddleware");
const hash=bcrypt.hashSync("CurrentStaffPassword",4);
function session(){
    return {userId:1,role:"staff",passwordFingerprint:createPasswordFingerprint(hash),
        destroy(fn){this.closed=true;fn();}};
}
function response(){
    return {code:200,status(code){this.code=code;return this;},set(){},clearCookie(){},
        redirect(url){this.url=url;},json(data){this.data=data;return this.code;}};
}
function call(fn,body,auth=session()){
    return fn({body,params:{id:"1"},session:auth},response());
}
test("Announcement creation uses signed-in author and trims content",async t=>{
    const create=t.mock.method(db.Announcement,"create",async()=>{});
    assert.equal(await call(posts.create,{title:" Update ",message:" Test ",created_by:2}),201);
    assert.deepEqual(create.mock.calls[0].arguments[0],{title:"Update",message:"Test",created_by:1});
});
test("Reject blank and oversized posts",async()=>{
    for(const message of ["  ","a".repeat(5001),false])
        assert.equal(await call(posts.create,{title:"Title",message}),400);
});
test("Edit preserves authorship and removal reports stale IDs",async t=>{
    const row={update:t.mock.fn(async()=>{})};
    t.mock.method(db.Announcement,"findByPk",async()=>row);
    t.mock.method(db.Announcement,"destroy",async()=>0);
    assert.equal(await call(posts.edit,{title:"Title",message:"New",created_by:9}),200);
    assert.deepEqual(row.update.mock.calls[0].arguments[0],{title:"Title",message:"New"});
    assert.equal(await call(posts.remove),404);
});
test("Profile changes only update staff name",async t=>{
    const row={update:t.mock.fn(async()=>{})};
    t.mock.method(db.StaffUser,"findByPk",async()=>row);
    assert.equal(await call(staff.rename,{name:"  "}),400);
    assert.equal(await call(staff.rename,{name:"Elio",email:"ignore"}),200);
    assert.deepEqual(row.update.mock.calls[0].arguments[0],{name:"Elio"});
});
const body={current:"CurrentStaffPassword",password:"DifferentPassword",confirm:"DifferentPassword"};
test("Wrong current password and mismatches fail",async t=>{
    t.mock.method(db.StaffUser,"findByPk",async()=>({password_hash:hash}));
    assert.equal(await call(staff.password,{...body,current:"wrong"}),403);
    assert.equal(await call(staff.password,{...body,confirm:"wrong"}),400);
});
test("Staff password change invalidates other sessions",async t=>{
    const user={password_hash:hash},auth=session(),old=session(),res=response();
    t.mock.method(db.StaffUser,"findByPk",async()=>user);
    t.mock.method(db.StaffUser,"update",async data=>{Object.assign(user,data);return [1];});
    await call(staff.password,body,auth);
    assert.ok(auth.closed);
    assert.ok(await bcrypt.compare(body.password,user.password_hash));
    await requireStaff({session:old},res,()=>assert.fail());
    assert.ok(old.closed);
    assert.equal(res.url,"/login");
});
