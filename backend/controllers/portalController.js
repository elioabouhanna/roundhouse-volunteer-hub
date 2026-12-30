"use strict";
const {Volunteer,Skill,ShiftAssignment,Shift,Event,VolunteerHour}=require("../models");

// Only the authenticated session determines whose records are returned.
exports.me=async(req,res)=>{
    res.set("Cache-Control","no-store");
    const id=req.session?.volunteerId;
    if(req.session?.role!=="volunteer"||!id)
        return res.status(403).json({success:false,message:"Volunteer access required."});
    const where={volunteer_id:id};
    const shift=()=>({model:Shift,as:"shift",attributes:["shift_id","start_time","end_time"],
        include:[{model:Event,as:"event",attributes:["title","event_date","location","status","description"]}]});
    try{
        const profile=await Volunteer.findOne({
            where:{...where,status:"active"},
            attributes:["first_name","last_name","email","phone","created_at"],
            include:[{model:Skill,as:"skills",attributes:["skill_name"],through:{attributes:[]}}]
        });
        if(!profile)return res.status(403).json({success:false,message:"Account unavailable."});
        const [assignments,hours]=await Promise.all([
            ShiftAssignment.findAll({where,attributes:["assignment_id","absent_at","arrival_ms","departure_ms"],include:[shift()]}),
            VolunteerHour.findAll({where,attributes:["hours_id","shift_id","hours_date","hours"],include:[shift()],
                order:[["hours_date","DESC"],["hours_id","DESC"]]})
        ]);
        const address=(process.env.VOLUNTEER_CONTACT_EMAIL||"").trim();
        const contact=/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(address)?address:null;
        return res.json({success:true,data:{profile,contact,shifts:assignments.map(a=>a.shift?{...(a.shift.toJSON?.()||a.shift),assignment_id:a.assignment_id,absent:Boolean(a.absent_at),arrival_ms:a.arrival_ms,departure_ms:a.departure_ms}:null).filter(s=>s?.event).map(s=>{
            if(s.event.status!=="upcoming")return s;
            try{
                const {calendar,ics}=require("../utils/shiftEmail").message(s.event,s,{});
                return {...(s.toJSON?.()||s),calendar,ics};
            }catch{return s;}
        }),hours}});
    }catch{
        return res.status(500).json({success:false,message:"Could not load your records. Please try again."});
    }
};

const bcrypt=require("bcrypt");
const {VolunteerAccount}=require("../models");
const {createPasswordFingerprint}=require("../utils/passwordFingerprint");
exports.password=async(req,res)=>{
    res.set("Cache-Control","no-store");
    const fail=(code,message)=>res.status(code).json({success:false,message});
    const session=req.session;
    if(session?.role!=="volunteer"||!session.userId||!session.volunteerId||!session.passwordFingerprint)
        return fail(403,"Volunteer access required.");
    const {current,password,confirm}=req.body||{};
    if(typeof current!=="string"||!current||Buffer.byteLength(current)>72||
        typeof password!=="string"||[...password.trim()].length<12||Buffer.byteLength(password)>72||password!==confirm)
        return fail(400,"Enter your current password and matching new passwords of at least 12 characters and up to 72 bytes.");
    try{
        const where={account_id:session.userId,volunteer_id:session.volunteerId};
        const account=await VolunteerAccount.findOne({where,attributes:["password_hash"]});
        if(!account||createPasswordFingerprint(account.password_hash)!==session.passwordFingerprint)
            return fail(401,"Sign in again.");
        if(!await bcrypt.compare(current,account.password_hash))return fail(403,"Check your current password.");
        if(await bcrypt.compare(password,account.password_hash))return fail(400,"Choose a different password.");
        const hash=await bcrypt.hash(password,12);
        const [changed]=await VolunteerAccount.update({password_hash:hash},{where:{...where,password_hash:account.password_hash}});
        if(!changed)return fail(409,"Your account changed. Sign in again.");
        session.destroy(()=>{
            res.clearCookie("connect.sid",{path:"/"});
            res.json({success:true,message:"Password changed. Sign in again."});
        });
    }catch{return fail(500,"Could not update the password. Please try again.");}
};
