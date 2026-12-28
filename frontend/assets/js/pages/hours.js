"use strict";
(() => {
    const $=id=>document.getElementById(id);
    const api=window.RoundhouseAPI, query=new URLSearchParams(location.search);
    const {item,avatar,picker}=RoundhouseUI;
    let peopleList=[],rows=[],events=[],today,page=1,editing=null;
    const name=v=>v.first_name+" "+v.last_name;
    const time=s=>s.start_time.slice(0,5)+"–"+s.end_time.slice(0,5);
    function render(){
        const term=$("person").value?"":$("find").value.trim().toLowerCase();
        const matches=new Set(peopleList.filter(v=>(name(v)+" "+v.email).toLowerCase().includes(term)).map(v=>v.volunteer_id));
        const filtered=rows.filter(r=>(!term||matches.has(r.volunteer_id))&&(!$("person").value||r.volunteer_id==$("person").value)
            && r.hours_date>=$("from").value && (!$("to").value||r.hours_date<=$("to").value));
        const total=filtered.reduce((n,r)=>n+Math.round(r.hours*100),0)/100;
        $("total").textContent=total+" h";
        $("count").textContent=new Set(filtered.map(r=>r.volunteer_id)).size;
        $("entries").textContent=filtered.length;
        $("summary").hidden=!!filtered.length;
        $("labels").hidden=!filtered.length;
        $("summary").textContent=$("to").value && $("from").value>$("to").value ?
            "Choose an end date on or after the start date." : "No matching hours. Adjust the filters or record time worked.";
        const pages=Math.max(1,Math.ceil(filtered.length/10));
        page=Math.min(pages,Math.max(1,page));
        $("prev").parentElement.hidden=pages===1;
        $("prev").disabled=page===1;
        $("next").disabled=page===pages;
        $("page").textContent=page+" / "+pages;
        $("rows").replaceChildren();
        for(const r of filtered.slice((page-1)*10,page*10)){
            const row=document.createElement("article"), description=document.createElement("div");
            const detail=document.createElement("small"), hours=document.createElement("strong");
            const button=document.createElement("button");
            row.className="record columns";
            description.className="worker";
            description.append(avatar(r.volunteer),item("strong","",name(r.volunteer)));
            const date=new Date(r.hours_date+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
            const activity=item("span",r.shift?"":"manual",r.shift?r.shift.event.title:"Manual entry");
            if(r.shift)activity.append(item("small","",time(r.shift)));
            hours.textContent=Number(r.hours)+" h";
            button.className="rh-btn rh-btn-secondary rh-btn-sm";
            button.textContent="•••";
            button.setAttribute("aria-label","Actions for "+name(r.volunteer));
            button.onclick=()=>{
                const actions=$("options");
                $("owner").textContent=name(r.volunteer)+" · "+date;
                $("edit").onclick=()=>{actions.close();open(r);};
                $("history").href="/hours?volunteer_id="+r.volunteer_id;
                actions.showModal();
            };
            row.append(description,item("time","",date),activity,hours,button);
            $("rows").append(row);
        }
    }
    function shifts(){
        $("shift").replaceChildren(new Option("Manual entry",""));
        for(const e of events){
            if(e.status==="cancelled"||e.event_date!==$("day").value)continue;
            for(const s of e.shifts){
                if(s.assignments.some(a=>a.volunteer_id==$("who").value))
                    $("shift").add(new Option(e.title+" · "+time(s),s.shift_id));
            }
        }
    }
    function open(r,preselect=false){
        editing=r;
        $("heading").textContent=r?"Edit hours":"Record hours";
        $("warning").hidden=true;
        $("who").value=r?.volunteer_id||$("person").value;
        $("who").disabled=!!r;
        picker($("picker"),peopleList,id=>{
            $("who").value=id||"";
            shifts();
            $("warning").hidden=true;
        },()=>false,$("who").value,!!r);
        $("day").value=r?.hours_date||(preselect&&query.get("day"))||today;
        $("amount").value=r?.hours||"";
        shifts();
        $("shift").value=r?.shift_id||(preselect&&query.get("shift"))||"";
        if(!$("shift").value)$("shift").value="";
        $("modal").showModal();
    }
    async function reload(){
        const result=await api.get("/api/hours");
        rows=result.data;
        today=result.today;
        $("day").max=today;
        $("error").hidden=true;
        render();
    }
    $("entry").onsubmit=async ev=>{
        ev.preventDefault();
        if($("save").disabled)return;
        if(!$("who").value){
            $("warning").textContent="Select a volunteer first.";
            $("warning").hidden=false;
            return;
        }
        $("save").disabled=true;
        const data={volunteer_id:+$("who").value,hours_date:$("day").value,
            shift_id:+$("shift").value||null,hours:$("amount").value};
        try{
            if(editing)await api.put("/api/hours/"+editing.hours_id,data);
            else await api.post("/api/hours",data);
            $("modal").close();
            window.RoundhouseNotify.success("Hours saved.");
            page=1;
            try{await reload();}
            catch{showError("Saved. Refresh to reload the history.");}
        }catch(err){
            $("warning").textContent=err.message;
            $("warning").hidden=false;
        }finally{$("save").disabled=false;}
    };
    function showError(message){
        $("error").textContent=message;
        $("error").hidden=false;
    }
    $("entry").oninput=()=>{$("warning").hidden=true;};
    $("modal").oncancel=e=>{if($("save").disabled)e.preventDefault();};
    $("close").onclick=$("cancel").onclick=()=>{if(!$("save").disabled)$("modal").close();};
    $("who").onchange=$("day").onchange=shifts;
    $("add").onclick=()=>open(null);
    $("prev").onclick=()=>{page--;render();};
    $("next").onclick=()=>{page++;render();};
    for(const id of ["person","from","to"])$(id).onchange=()=>{page=1;render();};
    function markPeriod(selected){
        document.querySelectorAll("[data-period]").forEach(b=>b.setAttribute("aria-pressed",String(b===selected)));
    }
    for(const field of ["from","to"])$(field).addEventListener("change",()=>markPeriod(null));
    $("clear").onclick=()=>{
        markPeriod(null);
        $("find").value=$("person").value=$("from").value=$("to").value="";
        history.replaceState(null,"","/hours");
        page=1;
        render();
    };
    $("find").oninput=()=>{$("person").value="";page=1;render();};
    document.querySelectorAll("[data-period]").forEach(b=>b.onclick=()=>{
        if(!today)return;
        markPeriod(b);
        const d=new Date(today+"T12:00:00Z");
        if(b.dataset.period==="week")d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
        if(b.dataset.period==="month")d.setUTCDate(1);
        $("from").value=d.toISOString().slice(0,10);
        $("to").value=today;
        page=1;render();
    });
    Promise.all([api.get("/api/volunteers"),api.get("/api/events"),reload()]).then(([people,schedule])=>{
        peopleList=people.data;
        events=schedule.data;
        for(const v of people.data){
            for(const id of ["who","person"])$(id).add(new Option(name(v)+" · #"+v.volunteer_id,v.volunteer_id));
        }
        $("person").value=query.get("volunteer_id")||"";
        render();
        if($("person").value)$("find").value=$("person").selectedOptions[0].text;
        $("add").disabled=false;
        if(query.has("shift")&&$("person").value){
            open(rows.find(r=>r.shift_id==query.get("shift")&&r.volunteer_id==$("person").value)||null,true);
        }else if(query.get("new")==="1")open(null);
        if(query.has("shift")||query.has("new"))history.replaceState(null,"","/hours"+($("person").value?"?volunteer_id="+$("person").value:""));
    }).catch(err=>showError(err.message));
})();
