"use strict";
window.attendanceInsights=function(personal){
 const item=(tag,text="",cls="")=>{
  const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;
 };
 const section=item("section","","rh-card attendance-insights");
 const head=item("div","","ai-heading"),period=item("select","","rh-select");
 period.setAttribute("aria-label","Attendance period");
 for(const [value,label] of [["all","All time"],["30","Last 30 days"],["90","Last 90 days"]])period.add(new Option(label,value));
 head.append(item("h2",personal?"My attendance":"Shift attendance","rh-card-title"),period);
 const body=item("div");
 body.setAttribute("aria-live","polite");
 section.append(head,body);
 let version=0;
 const pct=n=>n===null?"—":n+"%";
 period.onchange=async()=>{
  const token=++version;
  body.textContent="Loading attendance…";
  try{
   const {data:d}=await window.RoundhouseAPI.get(personal?"/api/portal/attendance-summary":"/api/attendance-summary",{days:period.value});
   if(token!==version)return;
   if(personal&&d.present===0&&d.absent===0&&d.unknown===0&&d.missingCheckout===0){
    body.replaceChildren(item("p","No completed shifts in this period. Manual hours count toward your service total, but do not affect shift attendance.","note"));
    return;
   }
   const grid=item("div","","ai-grid");
   const metric=(title,value,caption)=>{
    const cell=item("div");
    cell.append(item("span",title),item("strong",value),item("small",caption));
    grid.append(cell);
   };
   metric("Attendance",pct(d.attendance),d.present+" present · "+d.absent+" confirmed absent");
   metric("Punctuality",pct(d.punctuality),d.onTime+" on time · "+d.late+" late");
   metric("Unverified",d.unknown,"No check-in, shift hours or absence mark");
   metric("Missing checkout",d.missingCheckout,"Checked in without a departure scan");
   const details=item("details");
   details.append(item("summary","How these numbers work"),item("p","Each finished shift in a completed event counts once per assigned volunteer. A check-in or recorded shift hours count as present. Unverified records are excluded from the attendance rate. Punctuality uses check-ins through the scheduled start minute in Beirut. A dash means there is no qualifying data."));
   body.replaceChildren(grid,details);
  }catch{if(token===version)body.textContent="Could not load attendance. Refresh to retry.";}
 };
 period.onchange();
 return section;
};
