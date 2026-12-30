"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),bcrypt=require("bcrypt");
const {VolunteerAccount}=require("../models");
const {password}=require("../controllers/portalController");
const {createPasswordFingerprint}=require("../utils/passwordFingerprint");
const current="Old passphrase 123",fresh="Updated passphrase 456",hash=bcrypt.hashSync(current,4);
async function run(t,body={},session={},affected=1){
    let destroyed=false,cleared=false;
    const lookup=t.mock.method(VolunteerAccount,"findOne",async()=>({password_hash:hash}));
    const write=t.mock.method(VolunteerAccount,"update",async()=>[affected]);
    const req={body:{current,password:fresh,confirm:fresh,volunteer_id:99,...body},
        session:{role:"volunteer",userId:3,volunteerId:6,passwordFingerprint:createPasswordFingerprint(hash),
        destroy(cb){destroyed=true;cb();},...session}};
    const res={code:200,set(){},status(n){this.code=n;return this;},json(result){this.result=result;},clearCookie(){cleared=true;}};
    await password(req,res);
    return {lookup,write,destroyed,cleared,res};
}
for(const [name,body,session,code] of [
    ["staff",{}, {role:"staff"},403],["stale session",{},{passwordFingerprint:"stale"},401],
    ["incorrect current password",{current:"wrong"},{},403],["short password",{password:"x",confirm:"x"},{},400],
    ["byte limit",{password:"é".repeat(37),confirm:"é".repeat(37)},{},400],
    ["mismatch",{confirm:"no"},{},400],["reuse",{password:current,confirm:current},{},400]
])test("Volunteer password rejects "+name,async t=>{
    const result=await run(t,body,session);
    assert.equal(result.res.code,code);assert.equal(result.write.mock.callCount(),0);assert.ok(!result.destroyed);
});
test("Volunteer password updates only the signed-in account and ends session",async t=>{
    const {write,lookup,res,destroyed,cleared}=await run(t);
    assert.deepEqual(lookup.mock.calls[0].arguments[0].where,{account_id:3,volunteer_id:6});
    const [values,options]=write.mock.calls[0].arguments;
    assert.deepEqual(options.where,{account_id:3,volunteer_id:6,password_hash:hash});
    assert.ok(await bcrypt.compare(fresh,values.password_hash));assert.ok(destroyed&&cleared&&res.result.success);
});
test("Concurrent replacement cannot be overwritten",async t=>{
    const {res,destroyed}=await run(t,{},{},0);
    assert.equal(res.code,409);assert.ok(!destroyed);
});
test("HTTP change requires CSRF and invalidates another signed-in session",async t=>{
    process.env.NODE_ENV="test";
    process.env.SESSION_SECRET=require("node:crypto").randomBytes(32).toString("hex");
    const db=require("../models"),app=require("../server");
    const account={account_id:3,volunteer_id:6,password_hash:hash,volunteer:{status:"active",first_name:"Test",last_name:"User"}};
    t.mock.method(db.StaffUser,"findOne",async()=>null);
    t.mock.method(VolunteerAccount,"findOne",async()=>account);
    t.mock.method(VolunteerAccount,"update",async values=>{Object.assign(account,values);return [1];});
    const server=app.listen(0,"127.0.0.1");
    await require("node:events").once(server,"listening");
    t.after(()=>server.close());
    const base="http://127.0.0.1:"+server.address().port;
    async function session(){
        let cookie="";
        async function call(path,body,method=body?"POST":"GET"){
            const r=await fetch(base+path,{redirect:"manual",headers:{cookie},method,body:body?new URLSearchParams(body):undefined});
            if(r.headers.get("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];
            return {status:r.status,location:r.headers.get("location"),text:await r.text()};
        }
        const token=async path=>(await call(path)).text.match(/name="csrf-token"\s+content="([a-f0-9]{64})"/)[1];
        const login=await call("/auth/login",{email:"test@example.org",password:current,_csrf:await token("/login")});
        assert.equal(login.location,"/volunteer");
        return {call,csrf:await token("/volunteer/profile")};
    }
    const one=await session(),two=await session();
    const path="/api/portal/password",body={current,password:fresh,confirm:fresh};
    assert.equal((await one.call(path,body,"PUT")).status,403);
    assert.equal((await one.call(path,{...body,_csrf:one.csrf},"PUT")).status,200);
    for(const user of [one,two])assert.equal((await user.call("/volunteer/profile")).location,"/login");
});
