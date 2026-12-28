"use strict";
document.addEventListener("DOMContentLoaded",async()=>{
    const box=document.getElementById("upcoming-events");
    try {
        const result=await window.RoundhouseAPI.get("/api/events");
        const now=new Date();
        const today=now.toLocaleDateString("sv-SE",{timeZone:"Asia/Beirut"});
        const rows=result.data.filter(e=>e.status==="upcoming"&&e.event_date>=today).slice(0,4);
        box.textContent=rows.length ? "" : "No upcoming events scheduled.";
        for(const item of rows) {
            const a=document.createElement("a");
            a.href="/events?id="+item.event_id;
            a.className="rh-card-footer";
            a.style.overflowWrap="anywhere";
            a.textContent=item.event_date+"   ·   "+item.title+"   ·   "+item.shifts.length+" shifts";
            box.append(a);
        }
    } catch {box.textContent="Schedule unavailable. Refresh to retry.";}
});
