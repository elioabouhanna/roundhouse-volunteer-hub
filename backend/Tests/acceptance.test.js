"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
process.env.SESSION_SECRET=require("node:crypto").randomBytes(32).toString("hex");
process.env.NODE_ENV="test";
const db=require("../models"),app=require("../server");
const history=require("../../frontend/assets/js/history");
const bcrypt=require("bcrypt");

test("Assignments without time appear once and never inflate totals",()=>{
    const shift=shift_id=>({shift_id,event:{event_date:"2026-01-01"}});
    const rows=history([shift(1),shift(2),{shift_id:3,event:{event_date:"2027-01-01"}}],
        [{hours_date:"2026-01-01",shift_id:1,hours:2},{hours_date:"2026-01-01",shift_id:null,hours:1}],"2026-12-28");
    assert.equal(rows.length,3);
    assert.equal(rows.find(r=>!r.recorded).shift.shift_id,2);
    assert.equal(rows.reduce((n,r)=>n+(r.hours||0),0),3);
});
test("Cancelled assignments remain identifiable",()=>{
    const rows=history([{shift_id:9,event:{event_date:"2026-01-01",status:"cancelled"}}],[],"2026-01-02");
    assert.equal(rows[0].label,"Cancelled");
});
for(const role of ["staff","volunteer"])test(role+" HTTP login, protected pages, CSRF, role separation and logout",async t=>{
    const password="Test-only-value",password_hash=bcrypt.hashSync(password,4);
    const staff={user_id:1,name:"Alex",password_hash};
    const account={account_id:2,volunteer_id:7,password_hash,volunteer:{first_name:"Alex",last_name:"Test",status:"active"}};
    t.mock.method(db.StaffUser,"findOne",async()=>role==="staff"?staff:null);
    t.mock.method(db.StaffUser,"findByPk",async()=>staff);
    t.mock.method(db.VolunteerAccount,"findOne",async()=>account);
    const server=app.listen(0,"127.0.0.1");
    await require("node:events").once(server,"listening");
    t.after(()=>server.close());
    let cookie="";
    async function request(path,body){
        const r=await fetch("http://127.0.0.1:"+server.address().port+path,{
            redirect:"manual",headers:{cookie},method:body?"POST":"GET",body:body?new URLSearchParams(body):undefined
        });
        if(r.headers.has("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];
        return {status:r.status,location:r.headers.get("location"),html:await r.text()};
    }
    const token=r=>r.html.match(/name="csrf-token"\s+content="([a-f0-9]{64})"/)[1];
    const home=role==="staff"?"/":"/volunteer";
    assert.equal((await request(home)).location,"/login");
    const login=await request("/login");
    const before=cookie;
    const result=await request("/auth/login",{email:"alex@example.org",password,_csrf:token(login)});
    assert.equal(result.location,home);
    assert.notEqual(cookie,before);
    const paths=role==="staff"?["/","/events","/volunteers","/skills","/account","/hours","/announcements"]:
        ["/volunteer","/volunteer/availability","/volunteer/shifts","/volunteer/profile","/volunteer/announcements","/volunteer/hours"];
    for(const path of paths){
        const page=await request(path);
        assert.equal(page.status,200,path);
        assert.ok(token(page));
    }
    const csrf=token(await request(home));
    assert.equal((await request(role==="staff"?"/api/portal/me":"/api/hours/history/8")).status,403);
    assert.equal((await request("/auth/logout",{})).status,403);
    if(role==="volunteer")assert.equal((await request("/api/announcements",{_csrf:csrf})).status,403);
    for(const path of role==="staff"?["/api/portal/availability"]:["/api/availability/1","/api/events/1/shifts/1/suggestions"])
        assert.equal((await request(path)).status,403);
    const old=cookie;
    assert.equal((await request("/auth/logout",{_csrf:csrf})).location,"/login");
    cookie=old;
    assert.equal((await request(home)).location,"/login");
});
