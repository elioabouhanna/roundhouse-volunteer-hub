"use strict";
module.exports=(db,S)=>db.define("CalendarLink",{
 volunteer_id:{type:S.INTEGER,primaryKey:true},credential:S.TEXT,calendar_id:S.STRING,
 entries:S.TEXT("long"),checked:S.DATE,problem:S.STRING
},{timestamps:false,tableName:"calendar_links"});
