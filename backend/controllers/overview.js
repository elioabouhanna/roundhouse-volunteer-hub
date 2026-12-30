"use strict";
const moment=require("moment-timezone");
const {sequelize,Sequelize}=require("../models");

function build([people,months,events],today){
 const monthly=Array.from({length:6},(_,i)=>{
  const month=today.clone().startOf("month").subtract(5-i,"months").format("YYYY-MM");
  const row=months.find(r=>r.ym===month);
  return {month,hours:Number(row?.hours||0),people:Number(row?.participants||0)};
 });
 const upcoming=events.map(e=>({id:e.event_id,title:e.title,day:e.day,
  capacity:Number(e.capacity),assigned:Number(e.assigned)}));
 const totals=upcoming.reduce((sum,e)=>({assigned:sum.assigned+e.assigned,
  capacity:sum.capacity+e.capacity}),{assigned:0,capacity:0});
 return {today:today.format("YYYY-MM-DD"),total:Number(people[0].total),active:Number(people[0].active),
  monthly,next:upcoming.slice(0,4),events:upcoming.length,...totals};
}
async function overview(req,res){
 res.set("Cache-Control","private, no-store");
 if(req.session?.role!=="staff"||!req.session.userId)return res.status(403).json({success:false,message:"Staff access required."});
 const now=moment.tz("Asia/Beirut"),today=now.format("YYYY-MM-DD");
 const start=now.clone().startOf("month").subtract(5,"months").format("YYYY-MM-DD");
 const select=(sql,bind={})=>sequelize.query(sql,{bind,type:Sequelize.QueryTypes.SELECT});
 try{
  const data=await Promise.all([
   select("SELECT COUNT(*) AS total,COUNT(CASE WHEN status='active' THEN 1 END) AS active FROM volunteers"),
   select(`SELECT LEFT(CAST(hours_date AS CHAR),7) AS ym,SUM(hours) AS hours,COUNT(DISTINCT volunteer_id) AS participants
     FROM volunteer_hours WHERE hours_date BETWEEN $start AND $today AND hours>0 GROUP BY ym`,{start,today}),
   select(`SELECT e.event_id,e.title,CAST(e.event_date AS CHAR) AS day,
     COALESCE(SUM(s.capacity),0) AS capacity,COALESCE(SUM(r.n),0) AS assigned
     FROM events e LEFT JOIN shifts s ON s.event_id=e.event_id
     LEFT JOIN (SELECT shift_id,COUNT(*) AS n FROM shift_assignments GROUP BY shift_id) r ON r.shift_id=s.shift_id
     WHERE e.status='upcoming' AND e.event_date >= $today
     GROUP BY e.event_id,e.title,e.event_date ORDER BY e.event_date,e.event_id`,{today})
  ]);
  return res.json({success:true,data:build(data,now)});
 }catch{return res.status(500).json({success:false,message:"Unable to load the overview."});}
}
module.exports={build,overview};
