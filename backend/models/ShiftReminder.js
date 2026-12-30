"use strict";
module.exports=(db,S)=>db.define("ShiftReminder",{
 assignment_id:{type:S.INTEGER,primaryKey:true},
 start_ms:{type:S.BIGINT,primaryKey:true},
 channel:{type:S.STRING(4),primaryKey:true},
 outcome:S.STRING(16),attempted_at:S.DATE
},{timestamps:false,tableName:"shift_reminders"});
