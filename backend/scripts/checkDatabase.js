"use strict";
// Local read-only verification. Never print connection settings or row contents.
const fs=require("node:fs");
const path=require("node:path");
const mysql=require("mysql2/promise");
const config=require("../config/config");
const mode=process.argv[2]||"development";
const expected=fs.readdirSync(path.join(__dirname,"../migrations")).filter(n=>n.endsWith(".js"));
const tables="volunteers volunteer_accounts staff_users skills volunteer_skills events shifts shift_assignments volunteer_hours announcements volunteer_availability volunteer_unavailability shift_skills calendar_links event_reviews shift_reminders cancellation_requests notification_reads sequelizemeta".split(" ");
function check(label,ok){
    console.log(ok?"PASS":"CHECK",label);
    if(!ok)process.exitCode=1;
}
async function main(){
    if(!["development","test"].includes(mode))throw Error();
    const {username:user,password,database,host,port}=config[mode];
    if(!database||!user)throw Error();
    console.log("Environment",mode);
    const db=await mysql.createConnection({user,password,database,host,port,connectTimeout:5000});
    try{
        const read=async sql=>(await db.query(sql))[0];
        const names=(await read("SELECT LOWER(TABLE_NAME) AS t FROM information_schema.tables WHERE table_schema=DATABASE()")).map(r=>r.t);
        for(const t of tables)check(t,names.includes(t));
        check("Attendance columns",(await read("SHOW COLUMNS FROM shift_assignments")).filter(r=>["arrival_ms","departure_ms"].includes(r.Field)).length===2);
        check("Absence columns",(await read("SHOW COLUMNS FROM shift_assignments")).filter(r=>["absent_at","absent_by"].includes(r.Field)).length===2);
        if(process.exitCode)return;
        const applied=(await read("SELECT name FROM SequelizeMeta")).map(r=>r.name);
        for(const file of expected)check(file,applied.includes(file));
        const cols=await read("SELECT COLUMN_NAME AS col FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='volunteers' AND column_name IN ('email','phone') AND is_nullable='NO'");
        check("Required volunteer contacts",cols.length===2);
        const indexes=await read("SELECT TABLE_NAME AS t, GROUP_CONCAT(column_name ORDER BY column_name) AS fields FROM information_schema.statistics WHERE table_schema=DATABASE() AND non_unique=0 GROUP BY table_name,index_name");
        for(const [table,keys] of [["volunteers","email"],["volunteer_accounts","email"],["volunteer_accounts","volunteer_id"],["volunteer_skills","skill_id,volunteer_id"],["shift_assignments","shift_id,volunteer_id"]]){
            check(table+" unique "+keys,indexes.some(i=>i.t===table&&i.fields===keys));
        }
        const checks={
            "Weekly windows valid":"SELECT 1 FROM volunteer_availability WHERE weekday NOT BETWEEN 1 AND 7 OR start_time>=end_time",
            "Shift skills linked":"SELECT 1 FROM shift_skills x LEFT JOIN shifts s USING(shift_id) LEFT JOIN skills k USING(skill_id) WHERE s.shift_id IS NULL OR k.skill_id IS NULL",
            "Capacity respected":"SELECT 1 FROM shifts s JOIN shift_assignments a USING(shift_id) GROUP BY s.shift_id,s.capacity HAVING COUNT(*)>s.capacity",
            "Daily time totals valid":"SELECT 1 FROM volunteer_hours GROUP BY volunteer_id,hours_date HAVING SUM(hours)>24 OR MIN(hours)<=0",
            "No duplicate time entries":"SELECT 1 FROM volunteer_hours GROUP BY volunteer_id,hours_date,shift_id HAVING COUNT(*)>1",
            "Linked hours match roster and date":"SELECT 1 FROM volunteer_hours h LEFT JOIN shift_assignments a ON a.volunteer_id=h.volunteer_id AND a.shift_id=h.shift_id LEFT JOIN shifts s ON s.shift_id=h.shift_id LEFT JOIN events e ON e.event_id=s.event_id WHERE h.shift_id IS NOT NULL AND (a.assignment_id IS NULL OR e.event_id IS NULL OR e.event_date<>h.hours_date OR e.status='cancelled')",
            "Account emails match profiles":"SELECT 1 FROM volunteer_accounts a LEFT JOIN volunteers v USING(volunteer_id) WHERE v.volunteer_id IS NULL OR v.email<>a.email",
            "No staff and volunteer login collision":"SELECT 1 FROM volunteer_accounts a JOIN staff_users s ON a.email=s.email"
        };
        for(const [label,sql] of Object.entries(checks))check(label,(await read(sql+" LIMIT 1")).length===0);
    }finally{await db.end();}
}
main().catch(e=>{console.error("Could not finish checks.",e.code||"Check local configuration.");process.exitCode=1;});
