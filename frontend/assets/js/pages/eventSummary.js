"use strict";
document.addEventListener("DOMContentLoaded",async()=>{
    const box=document.getElementById("upcoming-events");
    try {
        const result=await window.RoundhouseAPI.get("/api/events");
        const now=new Date();
        const today=now.toLocaleDateString("sv-SE",{timeZone:"Asia/Beirut"});
        const rows=result.data.filter(e=>e.status==="upcoming"&&e.event_date>=today).sort((a,b)=>a.event_date.localeCompare(b.event_date)).slice(0,4);
        box.textContent=rows.length ? "" : "No upcoming events scheduled.";
        for(const item of rows) {
            const a=document.createElement("a");
            a.href="/events?id="+item.event_id;
            a.className="event-jump";
            const when=document.createElement("time"),name=document.createElement("strong"),count=document.createElement("span");
            when.dateTime=item.event_date;
            when.textContent=new Date(item.event_date+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Beirut"});
            name.textContent=item.title;
            count.textContent=item.shifts.length+(item.shifts.length===1?" shift":" shifts");
            a.append(when,name,count);
            box.append(a);
        }
    } catch {box.textContent="Schedule unavailable. Refresh to retry.";}
});
