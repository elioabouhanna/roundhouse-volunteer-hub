"use strict";
const {sequelize,ShiftReminder}=require("../models");
const {run}=require("../utils/reminders");
(async()=>{
 console.log("Read-only preview. No mail will be sent.");
 console.log("Mail mode",process.env.SHIFT_EMAIL_MODE||"preview");
 const stats=await run({preview:true});
 console.log("Due now",stats.due,"Already claimed",stats.previous);
 for(const outcome of ["failed","pending"]){
  console.log(outcome,await ShiftReminder.count({where:{outcome}}));
 }
})().catch(()=>{console.error("Check database settings and migration.");process.exitCode=1;})
 .finally(()=>sequelize.close());
