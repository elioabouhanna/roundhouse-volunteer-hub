"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const db=require("../models");
const hours=require("../controllers/hourController");
const {requireCsrf}=require("../middleware/csrfMiddleware");
const base={hours:"1.50",hours_date:"2025-01-02",volunteer_id:1};
function call(body={},params={}){
    return hours[params.id?"edit":"create"]({body:{...base,...body},params},{
        set(){},status(code){this.code=code;return this;},json(){return this.code;}
    });
}
function mock(t,rows=[]){
    t.mock.method(db.sequelize,"transaction",async(o,fn)=>fn({LOCK:{UPDATE:true}}));
    t.mock.method(db.Volunteer,"findByPk",async()=>({}));
    t.mock.method(db.VolunteerHour,"findAll",async()=>rows);
    t.mock.method(db.VolunteerHour,"create",async data=>data);
    t.mock.method(db.VolunteerHour,"findByPk",async()=>({...base,update:async data=>data}));
    t.mock.method(db.Shift,"findByPk",async()=>({event_id:1}));
    t.mock.method(db.Event,"findByPk",async()=>({event_date:base.hours_date,status:"completed"}));
    t.mock.method(db.ShiftAssignment,"findOne",async()=>null);
}
test("Reject invalid dates, IDs and durations",async()=>{
    for(const input of [{hours_date:"2025-02-30"},{hours_date:"9999-01-01"},{hours:0},{hours:24.01},{hours:"1.001"},{volunteer_id:-1}])
        assert.equal(await call(input),400);
});
test("Create and correct a manual entry",async t=>{
    mock(t);
    assert.equal(await call(),201);
    assert.equal(await call({hours:2},{id:1}),200);
    assert.equal(await call({volunteer_id:2},{id:1}),404);
});
test("One manual total per day",async t=>{
    mock(t,[{shift_id:null,hours:1}]);
    assert.equal(await call(),409);
});
test("Daily limit includes shifts",async t=>{
    mock(t,[{shift_id:1,hours:23}]);
    assert.equal(await call(),409);
    assert.equal(await call({hours:1}),201);
});
test("Shift recording requires assignment",async t=>{
    mock(t);
    assert.equal(await call({shift_id:1}),409);
    db.ShiftAssignment.findOne.mock.mockImplementation(async()=>({}));
    assert.equal(await call({shift_id:1}),201);
});
test("Stale sign-in returns a fresh form",()=>{
    const req={method:"POST",path:"/auth/login",get:()=>undefined};
    assert.deepEqual(requireCsrf(req,{redirect:(...args)=>args},assert.fail),[303,"/login?error=expired"]);
});

test("Confirmed absence must be undone before recording shift hours",async t=>{
 mock(t);
 db.ShiftAssignment.findOne.mock.mockImplementation(async()=>({absent_at:new Date()}));
 assert.equal(await call({shift_id:2}),409);
});
