"use strict";
const moment=require("moment-timezone");
const {sequelize,Sequelize}=require("../models");
const {summarize}=require("./attendanceInsights");
const pdf=require("../utils/reportPdf");
const zone="Asia/Beirut";
const definitions={
 hours:{title:"Volunteer hours",columns:["Volunteer","Days","Manual hours","Shift hours","Total hours"],date:"h.hours_date",
 sql:`SELECT v.volunteer_id,v.first_name,v.last_name,COUNT(DISTINCT h.hours_date) AS days,
 SUM(IF(h.shift_id IS NULL,h.hours,0)) AS manual,SUM(IF(h.shift_id IS NULL,0,h.hours)) AS linked,
 SUM(h.hours) AS total FROM volunteer_hours h JOIN volunteers v ON v.volunteer_id=h.volunteer_id
 WHERE h.hours>0 AND h.hours_date<=$today`,
 order:" GROUP BY v.volunteer_id,v.first_name,v.last_name ORDER BY total DESC,v.volunteer_id",
 row:r=>[r.first_name+" "+r.last_name,Number(r.days),Number(r.manual),Number(r.linked),Number(r.total)]},
 events:{title:"Event staffing",columns:["Event","Date","Status","Shifts","Assigned","Capacity"],date:"e.event_date",
 sql:`SELECT e.title,CAST(e.event_date AS CHAR) AS day,e.status,COUNT(s.shift_id) AS shifts,
 COALESCE(SUM(roster.n),0) AS assigned,COALESCE(SUM(s.capacity),0) AS capacity
 FROM events e LEFT JOIN shifts s ON s.event_id=e.event_id
 LEFT JOIN (SELECT shift_id,COUNT(*) AS n FROM shift_assignments GROUP BY shift_id) roster ON roster.shift_id=s.shift_id WHERE 1=1`,
 order:" GROUP BY e.event_id,e.title,e.event_date,e.status ORDER BY e.event_date DESC,e.event_id",
 row:r=>[r.title,r.day,r.status,Number(r.shifts),Number(r.assigned),Number(r.capacity)]},
 attendance:{title:"Shift attendance",columns:["Event","Date","Start","Volunteer","Attendance","Arrival"],date:"e.event_date",
 sql:`SELECT e.title,CAST(e.event_date AS CHAR) AS day,e.status,s.start_time,s.end_time,v.first_name,v.last_name,
 a.arrival_ms,a.departure_ms,a.absent_at,EXISTS(SELECT 1 FROM volunteer_hours h WHERE h.shift_id=a.shift_id
 AND h.volunteer_id=a.volunteer_id AND h.hours>0) AS logged FROM shift_assignments a
 JOIN volunteers v ON v.volunteer_id=a.volunteer_id JOIN shifts s ON s.shift_id=a.shift_id
 JOIN events e ON e.event_id=s.event_id WHERE e.status='completed' AND e.event_date<=$today`,
 order:" ORDER BY e.event_date DESC,s.start_time,s.shift_id,v.volunteer_id",
 row:(r,now)=>{
   const c=summarize([r],now);
   if(!c.present&&!c.absent&&!c.unknown)return null;
   return [r.title,r.day,r.start_time.slice(0,5),r.first_name+" "+r.last_name,
     c.present?"Present":c.absent?"Absent":"Unverified",c.late?"Late":c.onTime?"On time":"—"];
 }}
};
function plan(q,now){
 const {kind,from="",to="",format="preview"}=q;
 if(![kind,from,to,format].every(x=>typeof x==="string")||!Object.hasOwn(definitions,kind)||
 !["preview","pdf","csv"].includes(format)||[from,to].some(d=>d&&!moment(d,"YYYY-MM-DD",true).isValid())||
 (from&&to&&from>to))return null;
 const def=definitions[kind],bind={},issued=moment.tz(now,zone).format("YYYY-MM-DD");
 let sql=def.sql;
 if(kind!=="events")bind.today=issued;
 if(from){sql+=" AND "+def.date+">=$from";bind.from=from;}
 if(to){sql+=" AND "+def.date+"<=$to";bind.to=to;}
 const period=from&&to?from+" to "+to:from?"From "+from:to?"Through "+to:"All dates";
 return {def,sql:sql+def.order,bind,issued,period,format,kind};
}
function csv({columns,rows}){
 const cell=value=>{
   if(typeof value==="number")return String(value);
   let text=String(value).replace(/[\x00-\x1f]/g," ");
   if(/^[\s\u200b]*[=+@\-＝＋＠－]/u.test(text))text="'"+text;
   return '"'+text.replaceAll('"','""')+'"';
 };
 return "\ufeff"+[columns,...rows].map(row=>row.map(cell).join(",")).join("\r\n")+"\r\n";
}
exports.get=async(req,res)=>{
 res.set("Cache-Control","private, no-store");
 const fail=(status,message)=>res.status(status).json({success:false,message});
 if(req.session?.role!=="staff"||!req.session.userId)return fail(403,"Staff access required.");
 const now=Date.now(),p=plan(req.query,now);
 if(!p)return fail(400,"Choose a valid report and date range.");
 try{
   const records=await sequelize.query(p.sql,{bind:p.bind,type:Sequelize.QueryTypes.SELECT});
   const rows=records.map(r=>p.def.row(r,now)).filter(Boolean);
   const report={title:p.def.title,columns:p.def.columns,period:p.period,issued:p.issued,rows};
   if(p.format==="preview")return res.json({...report,count:rows.length,rows:rows.slice(0,10)});
   if(!rows.length)return fail(404,"No matching records.");
   if(p.format==="pdf"&&rows.length>3000)return fail(413,"Choose a shorter period or download CSV.");
   const body=p.format==="csv"?csv(report):await pdf(report);
   return res.attachment("Roundhouse-"+p.kind+"-"+p.issued+"."+p.format).send(body);
 }catch{return fail(500,"Could not generate this report.");}
};
Object.assign(exports,{plan,csv});
