"use strict";
const {message}=require("../utils/shiftEmail");
const sample=message({title:"Community Food Distribution",location:"Beirut, Lebanon",event_date:"2027-01-15",description:"Please arrive ten minutes early."},{start_time:"09:00",end_time:"12:00"},{first_name:"Elio"});
console.log(sample.subject+"\n\n"+sample.text);
