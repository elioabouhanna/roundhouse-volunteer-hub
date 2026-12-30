"use strict";
(()=>{
 const $=id=>document.getElementById(id);
 const node=(tag,value,cls="")=>{
   const el=document.createElement(tag);el.textContent=value;el.className=cls;return el;
 };
 const date=(day,opts)=>new Date(day+"T12:00:00Z").toLocaleDateString("en-GB",{...opts,timeZone:"Asia/Beirut"});
 function bar(n,max,label){
   const p=document.createElement("progress");
   p.max=max||1;p.value=n;p.setAttribute("aria-label",label);
   return p;
 }
 function home(d){
   const time=$("overview-date");
   time.dateTime=d.today;
   const icon=window.rhIcon("calendar");
   time.replaceChildren(icon,date(d.today,{dateStyle:"full"}));
   for(const key of ["total","active","events"])$("stat-"+key).textContent=d[key].toLocaleString("en-GB");
   $("stat-hours").textContent=d.monthly.at(-1).hours.toLocaleString("en-GB");
   const list=$("next-events");
   list.replaceChildren();
   if(!d.next.length)list.append(node("p","No upcoming events. Create one to start scheduling."));
   for(const e of d.next){
     const a=node("a","","event-line");a.href="/events?id="+e.id;
     const tile=node("time",date(e.day,{month:"short"}));tile.dateTime=e.day;
     tile.append(node("b",e.day.slice(-2)));
     const progress=node("div",e.capacity?e.assigned+" / "+e.capacity+" filled":"No shifts");
     if(e.capacity)progress.append(bar(e.assigned,e.capacity,"Places filled"));
     a.append(tile,node("strong",e.title),progress);list.append(a);
   }
 }
 function analytics(d){
   const select=$("measure"),area=$("activity"),coverage=$("coverage");
   select.onchange=()=>{
     const key=select.value,max=Math.max(...d.monthly.map(r=>r[key]));
     area.replaceChildren();
     for(const m of d.monthly){
       const label=date(m.month+"-01",{month:"short",year:"numeric"});
       const row=node("div","");
       row.append(node("span",label),bar(m[key],max,label),node("strong",m[key].toLocaleString("en-GB")));
       area.append(row);
     }
   };
   select.onchange();
   coverage.replaceChildren(node("strong",d.capacity?Math.round(d.assigned*100/d.capacity)+"%":"—"),
    node("span",d.assigned+" of "+d.capacity+" places filled"),bar(d.assigned,d.capacity,"Total places filled"),
    node("span",(d.capacity-d.assigned)+" open places across "+d.events+(d.events===1?" event":" events")));
   const link=node("a","View upcoming events →");link.href="/events?status=upcoming";coverage.append(link);
 }
 async function load(){
   $("overview-error").hidden=true;
   try{
     const {data}=await window.RoundhouseAPI.get("/api/staff/overview");
     if($("staff-home"))home(data);else analytics(data);
   }catch{
     $("overview-error").hidden=false;
     for(const id of ["next-events","activity","coverage"])$(id)?.replaceChildren();
   }
 }
 $("overview-error").querySelector("button").onclick=load;
 load();
})();
if(document.getElementById("insights")){
 const item=(tag,text="",cls="")=>{
  const node=document.createElement(tag);node.textContent=text;node.className=cls;return node;
 };
 const section=item("section","","rh-card rh-card-body feedback-overview");
 section.append(item("h2","Event reviews","rh-card-title"));
 document.getElementById("insights").append(window.attendanceInsights(false),section);
 window.RoundhouseAPI.get("/api/review-summary").then(({data})=>{
  if(!data.total){section.append(item("p","Ratings and feedback will appear here after the first review."));return;}
  section.append(item("p",data.average+" / 5  ·  "+data.total+(data.total===1?" review":" reviews")+" across all events"));
  const grid=item("div","","feedback-grid");
  function chart(title,entries){
   const group=item("div");group.append(item("strong",title));
   for(const [label,count] of entries){
    const row=item("div","","feedback-bar"),bar=item("progress","",label);
    bar.max=data.total;bar.value=count;bar.setAttribute("aria-label",label);
    row.append(item("span",label),bar,item("strong",String(count)));group.append(row);
   }
   grid.append(group);
  }
  chart("Star ratings",data.ratings.map((count,i)=>[(i+1)+" ★",count]).reverse());
  chart("Estimated sentiment",Object.entries(data.tones));
  section.append(grid,item("small","English comments only for tone estimates. Open a completed event to read its reviews."));
 }).catch(()=>section.append(item("p","Review summary unavailable.")));
}
