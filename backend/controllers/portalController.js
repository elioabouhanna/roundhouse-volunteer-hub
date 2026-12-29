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
            ShiftAssignment.findAll({where,attributes:["assignment_id"],include:[shift()]}),
            VolunteerHour.findAll({where,attributes:["shift_id","hours_date","hours"],include:[shift()],
                order:[["hours_date","DESC"],["hours_id","DESC"]]})
        ]);
        return res.json({success:true,data:{profile,shifts:assignments.map(a=>a.shift).filter(s=>s?.event).map(s=>{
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
