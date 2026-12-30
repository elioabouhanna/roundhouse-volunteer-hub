"use strict";
(()=>{
 const by=id=>document.getElementById(id);
 const dialog=by("reports"),form=by("report-controls"),status=by("report-status"),table=by("report-table");
 const buttons=dialog.querySelectorAll("[data-export]");
 let revision=0;
 const descriptions={
   hours:"Recorded service through today, including manual entries. Each service date counts once per volunteer.",
   events:"All events in the selected period, including cancelled events. Assigned counts roster places across shifts.",
   attendance:"Finished shifts in completed events. A dash means no check-in time was recorded."
 };
 async function load(format){
   const request=++revision;
   buttons.forEach(b=>b.disabled=true);
   const params=new URLSearchParams(new FormData(form));
   const kind=params.get("kind"),preview=format==="preview";
   params.set("format",format);
   by("report-description").textContent=descriptions[kind];
   if(preview)table.replaceChildren();
   if(params.get("to")&&params.get("from")>params.get("to")){
     status.textContent="The end date must be on or after the start date.";return;
   }
   status.textContent=preview?"Loading preview…":"Preparing download…";
   try{
     const res=await fetch("/api/staff/reports?"+params,{cache:"no-store"});
     const type=res.headers.get("content-type")||"";
     if(!res.ok||!type.includes(preview?"application/json":format==="csv"?"text/csv":"application/pdf")){
       throw Error(type.includes("application/json")?(await res.json()).message:"Refresh the page and sign in again.");
     }
     const data=preview?await res.json():await res.blob();
     if(request!==revision)return;
     if(preview){
       if(!data.count){status.textContent="No matching records.";return;}
       const add=(parent,values,tag)=>{
         const row=parent.insertRow();
         for(const value of values){
           const cell=document.createElement(tag);
           cell.textContent=value;
           row.append(cell);
         }
       };
       add(table.createTHead(),data.columns,"th");
       const body=table.createTBody();
       for(const row of data.rows)add(body,row,"td");
       status.textContent="Showing "+data.rows.length+" of "+data.count+". Downloads include all matching rows.";
     }else{
       const link=document.createElement("a");
       link.href=URL.createObjectURL(data);
       link.download=res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1]||"Roundhouse-"+kind+"."+format;
       document.body.append(link);link.click();link.remove();
       setTimeout(()=>URL.revokeObjectURL(link.href),30000);
       status.textContent="Download started.";
     }
   }catch(error){
     if(request===revision)status.textContent=error.message||"Report unavailable.";
   }finally{
     if(request===revision&&table.tBodies.length)buttons.forEach(b=>b.disabled=false);
   }
 }
 by("reports-open").onclick=()=>{dialog.showModal();load("preview");};
 by("reports-close").onclick=()=>dialog.close();
 dialog.onclose=()=>revision++;
 form.onsubmit=e=>{e.preventDefault();load("preview");};
 form.onchange=()=>load("preview");
 form.onreset=e=>{e.preventDefault();form.elements.from.value=form.elements.to.value="";load("preview");};
 buttons.forEach(b=>b.onclick=()=>load(b.dataset.export));
})();
