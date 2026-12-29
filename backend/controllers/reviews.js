"use strict";
const {sequelize,Sequelize}=require("../models");
const classify=require("../utils/sentiment");
const eligible=" FROM events e JOIN shifts s ON s.event_id=e.event_id "+
 "JOIN volunteer_hours h ON h.shift_id=s.shift_id AND h.volunteer_id=$person "+
 "JOIN shift_assignments a ON a.shift_id=s.shift_id AND a.volunteer_id=h.volunteer_id "+
 "WHERE h.hours>0 AND e.status='completed'";
const read=(sql,bind)=>sequelize.query(sql,{bind,type:Sequelize.QueryTypes.SELECT});
function handle(fn){
 return async(req,res)=>{
  res.set("Cache-Control","no-store");
  try{await fn(req,res);}
  catch{return res.status(500).json({success:false,message:"Reviews are unavailable. Please try again."});}
 };
}
const fail=(res,status,message)=>res.status(status).json({success:false,message});
const valid=id=>/^[1-9]\d{0,9}$/.test(id)&&Number(id)<=2147483647;
exports.mine=handle(async(req,res)=>{
 const person=req.session.volunteerId;
 const data=await read("SELECT t.*,r.feedback,r.rating FROM (SELECT DISTINCT e.event_id,e.title,e.event_date"+
  eligible+") t LEFT JOIN event_reviews r ON r.event_id=t.event_id AND r.volunteer_id=$person ORDER BY t.event_date DESC",{person});
 res.json({success:true,data});
});
exports.save=handle(async(req,res)=>{
 const id=req.params.id,person=req.session.volunteerId;
 const {rating,feedback}=req.body||{};
 if(!valid(id)||!Number.isInteger(rating)||rating<1||rating>5||typeof feedback!=="string"||
    !feedback.trim()||feedback.length>1000)return fail(res,400,"Choose 1–5 stars and enter a comment of up to 1,000 characters.");
 const text=feedback.trim(),sentiment=classify(text);
 const saved=await sequelize.transaction(async transaction=>{
  const rows=await sequelize.query("SELECT e.event_id"+eligible+" AND e.event_id=$id LIMIT 1 FOR UPDATE",
   {bind:{id,person},type:Sequelize.QueryTypes.SELECT,transaction});
  if(!rows.length)return false;
  await sequelize.query("INSERT INTO event_reviews (event_id,volunteer_id,rating,feedback,sentiment,updated_at) "+
   "VALUES ($id,$person,$rating,$text,$sentiment,NOW()) ON DUPLICATE KEY UPDATE "+
   "rating=$rating,feedback=$text,sentiment=$sentiment,updated_at=NOW()",
   {bind:{id,person,rating,text,sentiment},transaction});
  return true;
 });
 if(!saved)return fail(res,403,"A completed event and recorded shift hours are required.");
 res.json({success:true,data:{rating,feedback:text}});
});
exports.staff=handle(async(req,res)=>{
 const id=req.params.id;
 if(!valid(id))return fail(res,400,"Invalid event.");
 const data=await read("SELECT rating,feedback,sentiment FROM event_reviews WHERE event_id=$id ORDER BY updated_at DESC",{id});
 res.json({success:true,data:data.map(r=>({...r,sentiment:classify(r.feedback)}))});
});
exports.summary=handle(async(req,res)=>{
 const rows=await read("SELECT rating,feedback FROM event_reviews",{});
 const tones={Positive:0,Mixed:0,Negative:0,Unclear:0},ratings=[0,0,0,0,0];
 let sum=0;
 for(const row of rows){
  tones[classify(row.feedback)]++;
  ratings[row.rating-1]++;
  sum+=Number(row.rating);
 }
 res.json({success:true,data:{tones,ratings,total:rows.length,average:rows.length?(sum/rows.length).toFixed(1):null}});
});
