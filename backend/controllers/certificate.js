"use strict";
const {Volunteer,VolunteerHour}=require("../models");
const moment=require("moment-timezone");
const render=require("../utils/servicePdf");

function summary(profile,rows,today){
    const days=new Set();
    let units=0;
    for(const {hours_date:date,hours} of rows){
        const n=Math.round(Number(hours)*100);
        if(!Number.isSafeInteger(n)||n<=0||date>today||!moment(date,"YYYY-MM-DD",true).isValid())continue;
        days.add(date);
        units+=n;
    }
    if(!units)return null;
    const dates=[...days].sort();
    return {name:[profile.first_name,profile.last_name].filter(Boolean).join(" ").replace(/\s+/g," ").trim(),
        hours:units/100,days:days.size,first:dates[0],last:dates.at(-1),issued:today};
}
exports.summary=summary;

exports.download=async(req,res)=>{
    res.set("Cache-Control","private, no-store");
    const id=req.session?.volunteerId;
    const fail=(code,message)=>res.status(code).json({success:false,message});
    if(!id||req.session.role!=="volunteer")return fail(403,"Volunteer access required.");
    try{
        const profile=await Volunteer.findOne({attributes:["first_name","last_name"],where:{volunteer_id:id,status:"active"}});
        if(!profile)return fail(403,"Account unavailable.");
        const rows=await VolunteerHour.findAll({attributes:["hours_date","hours"],where:{volunteer_id:id}});
        const data=summary(profile,rows,moment.tz("Asia/Beirut").format("YYYY-MM-DD"));
        if(!data)return fail(409,"No recorded service hours yet.");
        const pdf=await render(data);
        return res.attachment("Roundhouse-Service-"+data.issued+".pdf").send(pdf);
    }catch{
        return fail(500,"Certificate unavailable. Please try again.");
    }
};
