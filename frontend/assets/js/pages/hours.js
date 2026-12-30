"use strict";
(() => {
    const $=id=>document.getElementById(id);
    const api=window.RoundhouseAPI, query=new URLSearchParams(location.search);
    const {item,avatar,picker}=RoundhouseUI;
    let peopleList=[],rows=[],events=[],today,page=1,editing=null;
    const name=v=>v.first_name+" "+v.last_name;
    const time=s=>s.start_time.slice(0,5)+"–"+s.end_time.slice(0,5);
    const minutes=h=>Math.round(Number(h)*60);
    const duration=m=>[Math.floor(m/60)?Math.floor(m/60)+" h":"",m%60?m%60+" min":""].filter(Boolean).join(" ")||"0 h";
    const stamp=r=>new Date(r.hours_date+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
    const cents=r=>Math.round(Number(r.hours)*100);
    const sum=list=>list.reduce((n,r)=>n+cents(r),0);
    const totalLabel=list=>duration(minutes(sum(list)/100));
    function activity(r){
        if(!r.shift)return item("span","manual","Manual entry");
        const e=r.shift.event;
        const node=item(e.event_id?"a":"span","linked",e.title);
        if(e.event_id)node.href="/events?id="+encodeURIComponent(e.event_id);
        node.append(item("small","",time(r.shift)));
        return node;
    }
    function manage(r,individual=false,nested=false){
        const panel=$("options"),body=$("details");
        $("owner").textContent=individual?"Participation history":"Manage hours";
        $("choices").hidden=individual;
        $("return").hidden=!nested;
        $("return").onclick=()=>manage(r);
        panel.oncancel=ev=>{if(nested){ev.preventDefault();manage(r);}};
        $("dismiss").onclick=()=>panel.close();
        $("identity").replaceChildren(avatar(r.volunteer),item("strong","",name(r.volunteer)));
        body.replaceChildren();
        function record(x){
            const line=item("div","history-row","");
            const amount=item("strong","",duration(minutes(x.hours)));
            amount.title=Number(x.hours)+" h";
            line.append(item("time","",stamp(x)),activity(x),amount);
            body.append(line);
        }
        if(individual){
            const list=rows.filter(x=>x.volunteer_id===r.volunteer_id);
            const stats=item("div","history-stats","");
            for(const [label,value] of [["Total time",totalLabel(list)],["Days",new Set(list.map(x=>x.hours_date)).size],["Entries",list.length],["Manual",totalLabel(list.filter(x=>!x.shift))],["Shifts",totalLabel(list.filter(x=>x.shift))]]){
                const stat=item("span","",label);stat.append(item("strong","",value));stats.append(stat);
            }
            body.append(stats,item("h3","","All entries"));
            list.forEach(record);
        }else record(r);
        $("edit").onclick=()=>{panel.close();open(r,false,true);};
        $("history").onclick=()=>manage(r,true,true);
        if(!panel.open)panel.showModal();
        panel.scrollTop=0;
        $(nested?"return":"dismiss").focus({preventScroll:true});
    }
    function render(){
        const term=$("person").value?"":$("find").value.trim().toLowerCase();
        const matches=new Set(peopleList.filter(v=>(name(v)+" "+v.email).toLowerCase().includes(term)).map(v=>v.volunteer_id));
        const filtered=rows.filter(r=>(!term||matches.has(r.volunteer_id))&&(!$("person").value||r.volunteer_id==$("person").value)
            && (!$("activity").value||$("activity").value===(r.shift?"shift":"manual"))
            && r.hours_date>=$("from").value && (!$("to").value||r.hours_date<=$("to").value));
        const order=$("sort").value;
        const byName=(a,b)=>name(a.volunteer).localeCompare(name(b.volunteer));
        const byDate=(a,b)=>a.hours_date.localeCompare(b.hours_date)||a.hours_id-b.hours_id;
        filtered.sort({new:(a,b)=>byDate(b,a),old:byDate,az:byName,za:(a,b)=>byName(b,a),high:(a,b)=>b.hours-a.hours,low:(a,b)=>a.hours-b.hours}[order]);
        const total=sum(filtered)/100;
        $("total").textContent=total+" h";
        $("count").textContent=new Set(filtered.map(r=>r.volunteer_id)).size;
        $("entries").textContent=filtered.length;
        $("summary").hidden=!!filtered.length;
        $("labels").hidden=!filtered.length;
        $("summary").textContent=$("to").value && $("from").value>$("to").value ?
            "Choose an end date on or after the start date." : "No matching hours. Adjust the filters or record time worked.";
        const size=+$("limit").value,pages=Math.max(1,Math.ceil(filtered.length/size));
        page=Math.min(pages,Math.max(1,page));
        $("prev").parentElement.hidden=!filtered.length;
        $("counter").textContent=((page-1)*size+1)+"–"+Math.min(page*size,filtered.length)+" of "+filtered.length;
        $("prev").disabled=page===1;
        $("next").disabled=page===pages;
        $("page").textContent=page+" / "+pages;
        $("rows").replaceChildren();
        for(const r of filtered.slice((page-1)*size,page*size)){
            const row=document.createElement("article"), description=document.createElement("div");
            const hours=document.createElement("strong");
            const button=document.createElement("button");
            row.className="record columns";
            description.className="worker";
            const link=item("button","person-link",name(r.volunteer));
            link.onclick=()=>manage(r,true);
            description.append(avatar(r.volunteer),link);
            hours.textContent=duration(minutes(r.hours));
            hours.title=Number(r.hours)+" h";
            button.className="rh-btn rh-btn-secondary rh-btn-sm";
            button.textContent="•••";
            button.setAttribute("aria-label","Actions for "+name(r.volunteer));
            button.onclick=()=>manage(r);
            row.append(description,item("time","",stamp(r)),activity(r),hours,button);
            $("rows").append(row);
        }
    }
    let nestedEdit=false,autoTime=false;
    const setDuration=m=>{
        $("hrs").value=m==null?"":Math.floor(m/60);
        $("mins").value=m==null?"":m%60;
    };
    function suggest(){
        const opt=$("shift").selectedOptions[0];
        if(autoTime)setDuration(null);
        autoTime=false;
        if(opt?.value){
            const m=+opt.dataset.minutes;
            $("hint").textContent="Scheduled for "+duration(m)+". Adjust to the time worked.";
            if(!$("hrs").value&&!$("mins").value&&m>0){setDuration(m);autoTime=true;}
        }else $("hint").textContent="Use one manual total per day for work outside assigned shifts.";
    }
    function shifts(){
        $("shift").replaceChildren(new Option("Manual entry",""));
        const clock=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
        for(const e of events){
            if(e.status==="cancelled"||e.event_date!==$("day").value)continue;
            for(const s of e.shifts){
                if(!s.assignments.some(a=>a.volunteer_id==$("who").value&&!a.absent_at))continue;
                const option=new Option(e.title+" · "+time(s),s.shift_id);
                option.dataset.minutes=clock(s.end_time)-clock(s.start_time);
                $("shift").add(option);
            }
        }
        suggest();
    }
    $("shift").onchange=suggest;
    $("hrs").oninput=$("mins").oninput=()=>{autoTime=false;};
    const host=$("picker");
    function dropdown(on){
        const search=host.querySelector("input");
        const visible=on&&search&&!search.hidden;
        host.classList.toggle("show",!!visible);
        search?.setAttribute("aria-expanded",String(!!visible));
    }
    host.onfocusin=e=>dropdown(e.target.matches("input")||host.classList.contains("show"));
    host.onclick=e=>{if(e.target.matches("input"))dropdown(true);};
    host.oninput=()=>dropdown(true);
    host.onfocusout=e=>{if(!host.contains(e.relatedTarget))dropdown(false);};
    host.onkeydown=e=>{
        const search=host.querySelector("input");
        if(search.hidden)return;
        const list=[search,...host.querySelectorAll("button")];
        const index=list.indexOf(e.target);
        if(e.key==="Escape"&&host.classList.contains("show")){
            e.preventDefault();search.focus();dropdown(false);
        }else if(["ArrowUp","ArrowDown"].includes(e.key)){
            e.preventDefault();dropdown(true);
            list[Math.max(0,Math.min(list.length-1,index+(e.key==="ArrowDown"?1:-1)))].focus();
        }else if(e.key==="Enter"&&index===0){
            e.preventDefault();if(list.length===2)list[1].click();else dropdown(true);
        }
    };
    function open(r,preselect=false,nested=false){
        editing=r;
        nestedEdit=nested;
        $("back").hidden=!nested;
        $("heading").textContent=r?"Edit hours":"Record hours";
        $("warning").hidden=true;
        $("who").value=r?.volunteer_id||$("person").value;
        $("who").disabled=!!r;
        host.classList.remove("show");
        picker(host,peopleList,id=>{
            $("who").value=id||"";
            shifts();
            $("warning").hidden=true;
            if(id)dropdown(false);else queueMicrotask(()=>dropdown(true));
        },()=>false,$("who").value,!!r);
        const search=host.querySelector("input");
        search.setAttribute("role","combobox");
        search.setAttribute("aria-controls","results");
        search.setAttribute("aria-haspopup","dialog");
        search.autocomplete="off";
        const results=host.querySelector(".people-list");
        results.id="results";
        results.setAttribute("role","dialog");
        results.setAttribute("aria-label","Volunteer results");
        dropdown(false);
        $("day").value=r?.hours_date||(preselect&&query.get("day"))||today;
        autoTime=false;
        setDuration(r?minutes(r.hours):null);
        shifts();
        const wanted=r?.shift_id||(preselect&&query.get("shift"))||"";
        $("shift").value=wanted;
        if(wanted&&!$("shift").value){
            $("shift").add(new Option("Unavailable shift",wanted));
            $("shift").value=wanted;
            warn("This shift is unavailable. Check the assignment and work date.");
        }else suggest();
        $("modal").showModal();
        $("modal").scrollTop=0;
        $("close").focus({preventScroll:true});
    }
    function warn(message){$("warning").textContent=message;$("warning").hidden=false;}
    function leave(){
        if($("save").disabled)return;
        $("modal").close();
        if(nestedEdit)manage(editing);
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
        const m=60*Number($("hrs").value)+Number($("mins").value);
        if(!Number.isInteger(m)||m<1||m>1440)return warn("Enter a duration between 1 minute and 24 hours.");
        // Preserve stored hundredths when the displayed duration is unchanged.
        const amount=editing&&minutes(editing.hours)===m?cents(editing):Math.round(m*100/60);
        const data={volunteer_id:+$("who").value,hours_date:$("day").value,
            shift_id:+$("shift").value||null,hours:(amount/100).toFixed(2)};
        const existing=rows.filter(r=>r.hours_id!==editing?.hours_id&&r.volunteer_id==data.volunteer_id&&r.hours_date===data.hours_date);
        if(data.shift_id&&!$("shift").selectedOptions[0]?.dataset.minutes)return warn("Choose an available shift.");
        if(existing.some(r=>(r.shift_id||null)===data.shift_id))
            return warn(data.shift_id?"Already recorded for this shift. Edit the existing entry.":"A manual entry already exists for this day. Edit it to update the total.");
        if(sum(existing)+amount>2400)return warn("Daily hours cannot exceed 24.");
        $("save").disabled=true;
        try{
            if(editing)await api.put("/api/hours/"+editing.hours_id,data);
            else await api.post("/api/hours",data);
            $("modal").close();
            window.RoundhouseNotify.success("Hours saved.");
            if(!editing)page=1;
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
    $("modal").oncancel=e=>{if($("save").disabled||nestedEdit){e.preventDefault();leave();}};
    $("back").onclick=$("cancel").onclick=leave;
    $("close").onclick=()=>{if(!$("save").disabled)$("modal").close();};
    $("who").onchange=$("day").onchange=shifts;
    $("add").onclick=()=>open(null);
    $("prev").onclick=()=>{page--;render();};
    $("next").onclick=()=>{page++;render();};
    for(const id of ["person","from","to","limit","activity","sort"])$(id).onchange=()=>{page=1;render();};
    function markPeriod(selected){
        document.querySelectorAll("[data-period]").forEach(b=>b.setAttribute("aria-pressed",String(b===selected)));
    }
    for(const field of ["from","to"])$(field).addEventListener("change",()=>markPeriod($("from").value||$("to").value?null:document.querySelector('[data-period="all"]')));
    $("clear").onclick=()=>{
        markPeriod(document.querySelector('[data-period="all"]'));
        $("activity").value="";
        $("sort").value="new";
        $("find").value=$("person").value=$("from").value=$("to").value="";
        history.replaceState(null,"","/hours");
        page=1;
        render();
    };
    $("find").oninput=()=>{$("person").value="";page=1;render();};
    document.querySelectorAll("[data-period]").forEach(b=>b.onclick=()=>{
        if(!today)return;
        markPeriod(b);
        if(b.dataset.period==="all"){
            $("from").value=$("to").value="";
            page=1;render();return;
        }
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
        if(query.get("period")==="month")document.querySelector('[data-period="month"]').click();
        if(query.has("shift")&&$("person").value){
            open(rows.find(r=>r.shift_id==query.get("shift")&&r.volunteer_id==$("person").value)||null,true);
        }else if(query.get("new")==="1")open(null);
        if(query.has("shift")||query.has("new"))history.replaceState(null,"","/hours"+($("person").value?"?volunteer_id="+$("person").value:""));
    }).catch(err=>showError(err.message));
})();
