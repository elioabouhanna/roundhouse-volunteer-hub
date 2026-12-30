"use strict";
module.exports=(db,S)=>db.define("Cancellation",{
 assignment_id:{type:S.INTEGER,primaryKey:true},shift_id:S.INTEGER,event_id:S.INTEGER,
 volunteer_id:S.INTEGER,title:S.STRING(150),event_date:S.DATEONLY,start_time:S.TIME,end_time:S.TIME,
 reason:S.STRING(500),status:S.STRING(12),requested_at:S.DATE,decided_at:S.DATE,staff_id:S.INTEGER
},{timestamps:false,tableName:"cancellation_requests"});
