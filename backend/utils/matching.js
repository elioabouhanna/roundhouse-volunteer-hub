"use strict";
const requireValue=(ok,message,status=400)=>{
    if(!ok)throw Object.assign(new Error(message),{publicStatus:status});
};
const validTime=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
function validate(body){
    const {weekly,dates}=body||{};
    requireValue(Array.isArray(weekly)&&weekly.length<=7&&Array.isArray(dates)&&dates.length<=366,"Provide up to seven weekly windows and 366 dates.");
    const days=new Set();
    const windows=weekly.map(w=>{
        const {weekday,start_time,end_time}=w||{};
        requireValue(Number.isInteger(weekday)&&weekday>=1&&weekday<=7&&!days.has(weekday),"Use each weekday once.");
        days.add(weekday);
        requireValue(validTime(start_time)&&validTime(end_time)&&start_time<end_time,"Choose a start before the end on each selected day.");
        return {weekday,start_time,end_time};
    });
    for(const d of dates){
        const date=new Date(typeof d==="string"?d+"T12:00:00Z":NaN);
        requireValue(typeof d==="string"&&/^[1-9]\d{3}-\d\d-\d\d$/.test(d)&&Number.isFinite(+date)&&date.toISOString().slice(0,10)===d,"Invalid unavailable date.");
    }
    requireValue(new Set(dates).size===dates.length,"Remove duplicate unavailable dates.");
    return {weekly:windows,dates};
}
function availability({weekly,dates},date,shift){
    if(dates.includes(date))return "Day off";
    if(!weekly.length)return "Unknown";
    const weekday=new Date(date+"T12:00:00Z").getUTCDay()||7;
    return weekly.some(w=>w.weekday===weekday&&w.start_time.slice(0,5)<=shift.start_time.slice(0,5)&&
        w.end_time.slice(0,5)>=shift.end_time.slice(0,5))?"Available":"Outside hours";
}
function rank(people,targets,date,shift){
    const list=[];
    for(const p of people){
        if(p.status!=="active"||p.assigned||p.conflict)continue;
        const state=availability(p,date,shift);
        if(!["Available","Unknown"].includes(state))continue;
        const matches=targets.filter(t=>p.skills.some(s=>s.skill_id===t.skill_id));
        const skillPoints=targets.length?50*matches.length/targets.length:0;
        const experience=20*Math.min(3,p.experience)/3;
        const workload=10*Math.max(0,1-p.load/5);
        const points=skillPoints+(state==="Available"?20:0)+experience+workload;
        list.push({volunteer_id:p.volunteer_id,name:p.first_name+" "+p.last_name,email:p.email,
            skills:p.skills.map(s=>s.skill_name),matched:matches.map(s=>s.skill_name),state,
            experience:p.experience,load:p.load,score:Math.round(points*100/(targets.length?100:50))});
    }
    return list.sort((a,b)=>b.score-a.score||a.load-b.load||a.name.localeCompare(b.name)||a.volunteer_id-b.volunteer_id);
}
module.exports={validate,availability,rank,requireValue};
