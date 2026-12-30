"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {sequelize}=require("../models");
const cancellations=require("../controllers/cancellations"),inbox=require("../controllers/inbox");
const at=new Date();
test("Feedback and requests open their associated staff views",async t=>{
    t.mock.method(cancellations,"history",async()=>[{status:"pending",event_id:17,assignment_id:5,requested_at:at}]);
    t.mock.method(sequelize,"query",async sql=>sql.includes("event_reviews")?[{event_id:12,volunteer_id:3,updated_at:at,title:"Food"}]:[]);
    const items=await inbox.feed({id:2,role:"staff"});
    assert.deepEqual(items.map(x=>x.url).sort(),["/events?id=12&tab=reviews","/events?id=17&request=5"]);
});
test("Volunteer updates point to the matching hours, assignment and cancellation",async t=>{
    t.mock.method(cancellations,"history",async()=>[{status:"approved",assignment_id:4,decided_at:at}]);
    t.mock.method(sequelize,"query",async sql=>{
        if(sql.includes("shift_assignments"))return [{assignment_id:6,changed:at,created_at:at,start_time:"10:00",end_time:"11:00"}];
        if(sql.includes("volunteer_hours"))return [{hours_id:33,hours:1,updated_at:at}];
        return [];
    });
    const items=await inbox.feed({id:2,role:"volunteer",person:42});
    assert.deepEqual(items.map(x=>x.url).sort(),["/volunteer/hours?entry=33","/volunteer/shifts?assignment=6","/volunteer/shifts?decision=4"]);
});
