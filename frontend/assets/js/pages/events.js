"use strict";
(() => {
    const api=window.RoundhouseAPI, notify=window.RoundhouseNotify;
    const $=id=>document.getElementById(id);
    const base="/api/events", dialog=$("panel"), form=$("form");
    const query=new URLSearchParams(location.search);
    let events=[], current=Number(query.get("id")), busy=false, generation=0;
    function el(tag, cls="", value=""){
        const item=document.createElement(tag);
        item.className=cls;
        item.textContent=value;
        return item;
    }
    function btn(label,click,style="secondary"){
        const b=el("button","rh-btn rh-btn-sm rh-btn-"+style,label);
        b.type="button";
        b.onclick=click;
        return b;
    }
    const dateOf=e=>new Date(e.event_date+"T12:00:00");
    const format=e=>dateOf(e).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short",year:"numeric"});
    const cap=s=>s[0].toUpperCase()+s.slice(1);
    const url=e=>base+"/"+e.event_id;
    const shifts=e=>url(e)+"/shifts";
    const roster=(e,s)=>shifts(e)+"/"+s.shift_id+"/assignments";
    const times=s=>s.start_time.slice(0,5)+" – "+s.end_time.slice(0,5);
    const name=v=>v.first_name+" "+v.last_name;
    let month,dayFilter="";
    $("toggleMonth").onclick=()=>{
        $("month").hidden=!$("month").hidden;
        $("toggleMonth").textContent=$("month").hidden?"Show calendar":"Hide calendar";
        $("toggleMonth").setAttribute("aria-expanded",String(!$("month").hidden));
        dayFilter="";
        month=null;
        render();
    };
    function calendar(items){
        if($("month").hidden)return;
        const chosen=items.find(e=>e.event_id===current)||items[0];
        if(!month)month=chosen?dateOf(chosen):new Date();
        month.setDate(1);
        const header=el("div","line"),grid=el("div","month-grid");
        function move(n){
            month.setMonth(month.getMonth()+n);
            dayFilter="";
            render();
        }
        header.append(btn("‹",()=>move(-1)),el("strong","",month.toLocaleDateString("en-GB",{month:"long",year:"numeric"})),btn("›",()=>move(1)));
        header.firstChild.setAttribute("aria-label","Previous month");
        header.lastChild.setAttribute("aria-label","Next month");
        for(const day of "MTWTFSS")grid.append(el("small","",day));
        for(let i=0;i<(month.getDay()+6)%7;i++)grid.append(el("span"));
        const d=new Date(month);
        while(d.getMonth()===month.getMonth()){
            const key=d.toLocaleDateString("sv-SE");
            const group=items.filter(e=>e.event_date===key);
            const button=btn(String(d.getDate()),()=>{
                dayFilter=dayFilter===key?"":key;
                current=group[0].event_id;
                render();
            });
            button.className="date-cell";
            button.disabled=!group.length;
            button.setAttribute("aria-label",key+" · "+group.length+" events");
            button.setAttribute("aria-pressed",String(dayFilter===key));
            grid.append(button);
            d.setDate(d.getDate()+1);
        }
        $("month").replaceChildren(header,grid);
    }
    function render() {
        const list=$("list"), detail=$("detail");
        list.replaceChildren();
        detail.replaceChildren();
        const term=$("search").value.trim().toLowerCase();
        const status=$("status").value.toLowerCase();
        const filtered=events.filter(e=>(!status || e.status===status) &&
            [e.title,e.location,e.event_date].some(s=>s?.toLowerCase().includes(term)));
        calendar(filtered);
        const items=filtered.filter(e=>!dayFilter||e.event_date===dayFilter);
        const chosen=items.find(e=>e.event_id===current)||items[0];
        if(!chosen) {
            detail.append(el("h2","","No events to display"),el("p","sub",events.length ?
                "Try another search or status." : "Create an event to start scheduling your team."));
            return;
        }
        current=chosen.event_id;
        for(const e of items) {
            const row=btn("",()=>{
                current=e.event_id;
                history.replaceState(null,"","/events?id="+current);
                render();
                if(innerWidth<=1120) detail.scrollIntoView({block:"nearest"});
                else list.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
            });
            row.className="event";
            row.setAttribute("aria-pressed",String(e===chosen));
            const date=el("time","",dateOf(e).toLocaleDateString("en-GB",{month:"short"}));
            date.append(el("strong","",e.event_date.slice(-2)));
            const text=el("span");
            text.append(el("strong","",e.title),el("small","",cap(e.status)+" · "+e.event_date.slice(0,4)+" · "+e.shifts.length+(e.shifts.length===1?" shift":" shifts")));
            if(e.location)text.append(el("small","",e.location));
            row.append(date,text);
            list.append(row);
        }
        const e=chosen, editable=e.status==="upcoming", head=el("div","line");
        head.append(el("h2","",e.title),btn("Edit event",()=>eventForm(e)));
        const info=el("div","meta");
        info.append(el("span","rh-badge rh-badge-"+(editable?"primary":"neutral"),cap(e.status)),
            el("strong","",format(e)),el("span","rh-text-secondary",e.location||"Location pending"));
        detail.append(head,el("p","sub",e.description||""),info);
        const header=el("div","line");
        const filled=e.shifts.reduce((n,s)=>n+s.assignments.length,0);
        const capacity=e.shifts.reduce((n,s)=>n+s.capacity,0);
        const summary=el("div","shift-summary");
        summary.append(el("h3","","Shifts"));
        if(capacity)summary.append(el("small","rh-text-secondary",filled+" of "+capacity+" places filled"));
        header.append(summary);
        if(editable) header.append(btn("＋ Add shift",()=>shiftForm(e),"primary"));
        detail.append(header);
        if(!e.shifts.length) detail.append(el("p","sub","No shifts scheduled."));
        for(const s of e.shifts) {
            const card=el("section","shift"), line=el("div","line"), actions=el("div","actions");
            const n=s.assignments.length;
            const title=el("strong","",times(s));
            title.className="shift-time";
            title.prepend(window.rhIcon("clock"));
            title.append(el("small","rh-text-secondary",n+" of "+s.capacity+" assigned"));
            line.append(title,actions);
            if(editable){
                const edit=btn("",()=>shiftForm(e,s));
                edit.title="Edit shift";
                edit.setAttribute("aria-label","Edit shift "+times(s));
                edit.innerHTML='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/></svg>';
                actions.append(edit);
                if(n<s.capacity) actions.append(btn("Assign volunteer",()=>assign(e,s),"primary"));
            }
            if(n>=s.capacity) actions.append(el("span","rh-badge rh-badge-warning","Full"));
            const meter=el("progress");
            meter.max=s.capacity;
            meter.value=n;
            meter.setAttribute("aria-label","Shift occupancy");
            card.append(line,meter);
            if(s.targetSkills?.length){
                const tags=el("div","shift-tags");
                for(const skill of s.targetSkills)tags.append(el("span","rh-badge rh-badge-primary",skill.skill_name));
                card.append(tags);
            }
            if(!n) card.append(el("span","rh-text-secondary","No volunteers assigned."));
            for(const a of s.assignments) {
                const row=el("div","line roster"), v=a.volunteer;
                const person=el("div","person");
                person.title="Volunteer #"+v.volunteer_id;
                person.append(el("span","rh-avatar",(v.first_name[0]+v.last_name[0]).toUpperCase()),el("span","",name(v)));
                if(v.status!=="active") person.append(el("span","rh-badge rh-badge-danger","Inactive"));
                row.append(person);
                if(e.status!=="cancelled"&&e.event_date<=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Beirut"}).format(new Date())){
                    const link=el("a","rh-btn rh-btn-secondary rh-btn-sm","Review hours");
                    link.href="/hours?volunteer_id="+v.volunteer_id+"&shift="+s.shift_id+"&day="+e.event_date;
                    row.append(link);
                }
                if(e.status!=="completed") row.append(btn("Remove",()=>{
                    open("Remove volunteer?");
                    form.append(el("p","",name(v)+" · "+e.title+" · "+times(s)));
                    save("Remove",()=>api.delete(roster(e,s)+"/"+v.volunteer_id),true);
                },"ghost remove"));
                card.append(row);
            }
            detail.append(card);
        }
    }
    async function load(){
        const token=++generation;
        try {
            const response=await api.get(base);
            if(token!==generation) return;
            events=response.data.sort((a,b)=>Number(b.status==="upcoming")-Number(a.status==="upcoming"));
            render();
        } catch(err) {
            if(token===generation) {
                events=[];
                $("list").replaceChildren();
                $("detail").replaceChildren(el("p","sub",err.message),btn("Retry",load));
            }
        }
    }
    function close(){if(!busy) dialog.close();}
    $("close").onclick=close;
    dialog.oncancel=event=>{if(busy)event.preventDefault();};
    function open(title){
        $("heading").textContent=title;
        form.replaceChildren();
        form.onsubmit=e=>e.preventDefault();
        dialog.showModal();
    }
    function field(label,key,type="text",value="",required=true,max=150) {
        const wrap=el("label","",label);
        const input=el(type==="textarea"?"textarea":type==="select"?"select":"input","rh-input");
        if(input.tagName==="INPUT") input.type=type;
        input.name=key;
        input.required=required;
        input.value=value||"";
        if(type==="text"||type==="textarea")input.maxLength=max;
        wrap.append(input);
        form.append(wrap);
        return input;
    }
    function save(label,operation,danger=false){
        const error=el("div","rh-alert rh-alert-danger");
        error.hidden=true;
        error.setAttribute("role","alert");
        const actions=el("div","actions"),submit=el("button","rh-btn rh-btn-"+(danger?"danger":"primary"),label);
        submit.type="submit";
        actions.append(btn("Cancel",close),submit);
        form.append(error,actions);
        form.oninput=()=>error.hidden=true;
        form.onsubmit=async event=>{
            event.preventDefault();
            if(busy) return;
            const data=Object.fromEntries(new FormData(form));
            const controls=[...form.elements,$("close")];
            const disabled=controls.map(c=>c.disabled);
            controls.forEach(c=>c.disabled=true);
            busy=true;
            try {
                await operation(data);
                dialog.close();
                notify.success("Schedule updated.");
                dayFilter="";month=null;
                $("search").value=$("status").value="";
                await load();
            } catch(err) {
                error.textContent=err.message;
                error.hidden=false;
            } finally {
                controls.forEach((c,i)=>c.disabled=disabled[i]);
                busy=false;
            }
        };
        form.querySelector("input")?.focus();
    }
    function eventForm(e){
        open(e?"Edit event":"Create event");
        field("Event title","title","text",e?.title);
        field("Event date","event_date","date",e?.event_date);
        field("Location (optional)","location","text",e?.location,false);
        field("Description (optional)","description","textarea",e?.description,false,5000);
        const status=field("Status","status","select");
        for(const s of ["upcoming","completed","cancelled"]) status.add(new Option(cap(s),s));
        status.value=e?.status||"upcoming";
        form.append(el("p","","Cancelling preserves the roster and releases time conflicts. Completed rosters are read-only."));
        save(e?"Save changes":"Create event",async data=>{
            const response=e?await api.put(url(e),data):await api.post(base,data);
            current=response.data.event_id;
            history.replaceState(null,"","/events?id="+current);
        });
    }
    async function shiftForm(e,s){
        open(s?"Edit shift":"Add shift");
        form.append(el("p","",e.title+" · "+format(e)));
        field("Start","start_time","time",s?.start_time.slice(0,5));
        field("End (same day)","end_time","time",s?.end_time.slice(0,5));
        field("Volunteer capacity","capacity","number",s?.capacity||1).min=Math.max(1,s?.assignments.length||0);
        const section=el("fieldset","target-skills"),caption=el("legend","","Skills needed");
        section.append(caption,el("p","","Optional. Matching skills improve the score. Staff can still select a partial match."));
        const options=el("div","skill-options","Loading skills…");
        section.append(options);form.append(section);
        try{
            const {data}=await api.get("/api/skills");
            if(!dialog.open||!form.contains(section))return;
            options.textContent=data.length?"":"Create a skill in Skills to add it here.";
            for(const skill of data){
                const label=el("label"),input=el("input");
                input.type="checkbox";input.value=skill.skill_id;
                input.checked=!!s?.targetSkills?.some(t=>t.skill_id===skill.skill_id);
                label.append(input,document.createTextNode(skill.skill_name));options.append(label);
            }
            save(s?"Save shift":"Add shift",data=>{
                data.capacity=Number(data.capacity);
                data.skill_ids=[...options.querySelectorAll("input:checked")].map(i=>Number(i.value));
                return s?api.put(shifts(e)+"/"+s.shift_id,data):api.post(shifts(e),data);
            });
        }catch(err){options.textContent=err.message+" Reopen to retry.";}
    }
    async function assign(e,s){
        open("Assign volunteer");
        const heading=el("p","",e.title+" · "+format(e)+" · "+times(s));
        const loading=el("p","","Checking availability and skills…");
        form.append(heading,loading);
        try{
            const {data:{targets,people}}=await api.get(shifts(e)+"/"+s.shift_id+"/suggestions");
            if(!dialog.open||!form.contains(loading))return;
            loading.remove();
            if(!people.length){form.append(el("p","","No eligible volunteers. Check the roster and availability."));return;}
            const summary=el("details","score-info");
            summary.append(el("summary","","How scores work"),el("p","",
                "Skills 50 · Shared availability 20 · Experience 20 · Lighter workload 10. Without target skills the other factors scale to 100. Experience counts up to three completed shifts with recorded time and a matching skill, or any completed shift if no skills are set. Workload counts assignments over seven days ending on the shift date. Unknown availability earns no time points. Check with the volunteer before assigning."));
            form.append(el("strong","",targets.length?"Skills needed · "+targets.join(", "):"No skills specified"),summary);
            const search=field("Search eligible volunteers","filter","search","",false);
            search.placeholder="Name, email or skill";
            const count=el("p","match-count"),choices=el("div","match-list");
            const choice=el("p","match-selection","Select a volunteer below.");
            choice.setAttribute("role","status");
            form.append(count,choices,choice);
            let selected=null;
            save("Assign",()=>api.post(roster(e,s),{volunteer_id:selected.volunteer_id}));
            const submit=form.querySelector("[type=submit]");
            function draw(){
                selected=null;submit.disabled=true;choice.textContent="Choose a volunteer to continue.";
                const term=search.value.toLowerCase().trim();
                const rows=people.filter(p=>[p.name,p.email,...p.skills].some(v=>v.toLowerCase().includes(term)));
                count.textContent=rows.length?rows.length+" eligible · Highest score first":"No matches. Try a different name or skill.";
                choices.replaceChildren();choices.scrollTop=0;
                for(const p of rows){
                    const row=btn("",()=>{
                        selected=p;submit.disabled=false;
                        for(const b of choices.children)b.setAttribute("aria-pressed",String(b===row));
                        choice.textContent=p.name+(p.state==="Unknown"?" · Confirm availability with them.":" · Available for this shift");
                    });
                    row.className="match-row";row.setAttribute("aria-pressed","false");
                    const title=el("span","match-title");
                    title.append(el("strong","",p.name),el("strong","score",p.score+"/100"));
                    row.append(title,el("small","",p.email),el("span",p.state==="Available"?"known":"",p.state==="Unknown"?"Availability unknown":"Available"));
                    if(targets.length)row.append(el("span","","Skills "+p.matched.length+"/"+targets.length+(p.matched.length?" · "+p.matched.join(", "):"")));
                    row.append(el("small","",p.experience+" relevant past shifts · "+p.load+" shifts in 7 days"));
                    choices.append(row);
                }
            }
            search.addEventListener("input",draw);draw();
        }catch(err){if(form.contains(heading))heading.textContent=err.message;loading.remove();}
    }
    $("create").onclick=()=>eventForm();
    $("search").oninput=()=>{dayFilter="";render();};
    $("status").onchange=()=>{dayFilter="";render();};
    load();
    if(query.get("new")==="1"){
        history.replaceState(null,"","/events");
        eventForm();
    }
})();
