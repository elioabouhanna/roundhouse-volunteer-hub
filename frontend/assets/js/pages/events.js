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
    const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Beirut"}).format(new Date());
    const state=e=>e.status==="upcoming"&&e.event_date<today()?"past":e.status;
    const expanded=new Set();
    let focusRequest=Number(query.get("request"));
    let reviewEvent=query.get("tab")==="reviews"?current:0;
    let initialTarget=Boolean(reviewEvent);

    const pastOption=new Option("Past — pending completion","past");
    $("status").add(pastOption,2);
    const top=el("div","event-tools");
    const requests=btn("Cancellation requests",()=>{
        const box=$("cancellations");
        box.hidden=!box.hidden;
        requests.setAttribute("aria-expanded",String(!box.hidden));
        const queue=box.querySelector("details");
        if(queue)queue.open=true;
    });
    requests.setAttribute("aria-controls","cancellations");
    requests.setAttribute("aria-expanded","false");
    $("cancellations").hidden=true;
    $("create").before(top);
    top.append(requests,$("create"));
    const listMode=btn("List",()=>switchMode(false));
    const calendarMode=$("toggleMonth");
    calendarMode.before(listMode);
    calendarMode.textContent="Calendar";
    listMode.setAttribute("aria-pressed","true");
    calendarMode.setAttribute("aria-pressed","false");
    let month,dayFilter="";
    calendarMode.onclick=()=>switchMode(true);
    function switchMode(on){
        $("month").hidden=!on;
        calendarMode.setAttribute("aria-expanded",String(on));
        calendarMode.setAttribute("aria-pressed",String(on));
        listMode.setAttribute("aria-pressed",String(!on));
        dayFilter="";month=null;render();
    }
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
            const dots=el("span","day-dots");
            for(const status of new Set(group.map(state))){
                const dot=el("i","day-dot day-"+status);
                dot.setAttribute("aria-hidden","true");
                dots.append(dot);
            }
            if(group.length)button.append(dots);
            if(key===today())button.classList.add("is-today");
            button.setAttribute("aria-label",key+" · "+group.length+(group.length===1?" event":" events")+(group.length?" · "+[...new Set(group.map(state))].join(", "):""));
            button.setAttribute("aria-pressed",String(dayFilter===key));
            grid.append(button);
            d.setDate(d.getDate()+1);
        }
        $("month").replaceChildren(header,grid);
    }
    function render() {
        const list=$("list"), detail=$("detail");
        const position=list.scrollTop;
        list.replaceChildren();
        detail.replaceChildren();
        const term=$("search").value.trim().toLowerCase();
        const status=$("status").value.toLowerCase();
        const filtered=events.filter(e=>(!status || state(e)===status) &&
            [e.title,e.location,e.event_date].some(s=>s?.toLowerCase().includes(term)));
        if(dayFilter&&!filtered.some(e=>e.event_date===dayFilter))dayFilter="";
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
                current=e.event_id;reviewEvent=0;
                history.replaceState(null,"","/events?id="+current);
                render();
                if(innerWidth<=1120||detail.getBoundingClientRect().top<$("rh-topbar").getBoundingClientRect().bottom)detail.scrollIntoView({block:"start"});
                if(innerWidth>1120)list.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
            });
            row.className="event"+(e.event_date===today()?" is-today":"");
            row.setAttribute("aria-pressed",String(e===chosen));
            const date=el("time","",dateOf(e).toLocaleDateString("en-GB",{month:"short"}));
            date.append(el("strong","",e.event_date.slice(-2)));
            const text=el("span");
            const summary=e.status==="upcoming"&&e.event_date===today()?"Today":
                (state(e)==="past"?"Pending completion":cap(e.status))+" · "+e.event_date.slice(0,4);
            text.append(el("strong","",e.title),el("small","",summary+" · "+e.shifts.length+(e.shifts.length===1?" shift":" shifts")));
            const place=e.location?.split(" | GPS: ")[0].trim();
            if(place&&!e.title.split(/\s*[·|–—]\s*|\s+-\s+/).some(part=>part.trim().toLowerCase()===place.toLowerCase()))
                text.append(el("small","event-venue",place));
            row.append(date,text);
            list.append(row);
        }
        list.scrollTop=position;
        const selected=list.querySelector('[aria-pressed="true"]');
        if(selected&&document.activeElement!==$("search")){
            const r=selected.getBoundingClientRect(),bounds=list.getBoundingClientRect();
            if(r.top<bounds.top||r.bottom>bounds.bottom)list.scrollTop+=r.top-bounds.top-8;
        }
        const e=chosen, editable=e.status==="upcoming", head=el("div","line");
        head.append(el("h2","",e.title),btn("Edit event",()=>eventForm(e)));
        const info=el("div","meta");
        const pending=state(e)==="past";
        const statusBadge=el("span","rh-badge rh-badge-"+(pending?"warning":editable?"primary":"neutral"),
            pending?"Past — pending completion":editable&&e.event_date===today()?"Today":cap(e.status));
        statusBadge.prepend(el("i","event-dot"));
        const dateLabel=el("strong","event-fact",format(e));
        dateLabel.prepend(window.rhIcon("calendar"));
        const locationLabel=el("span","event-fact",e.location?.split(" | GPS: ")[0]||"Location pending");
        const pin=el("span","pin-icon");
        pin.innerHTML='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="3"/></svg>';
        locationLabel.prepend(pin);
        info.append(statusBadge,dateLabel,locationLabel);
        if(e.location&&e.status!=="cancelled"){
            const map=el("a","rh-btn rh-btn-secondary rh-btn-sm","Directions");
            map.href="https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(e.location.split(" | GPS: ").pop());
            map.target="_blank";map.rel="noopener noreferrer";info.append(map);
        }
        detail.append(head,info);
        if(e.description)detail.insertBefore(el("p","sub",e.description),info);
        const body=el("div"),reviews=el("div","review-list");
        if(e.status==="completed"){
            const tabs=el("div","event-tabs");
            function switchTab(on){
                reviewEvent=on?e.event_id:0;
                history.replaceState(null,"","/events?id="+e.event_id+(on?"&tab=reviews":""));
                activate(on);
            }
            const shiftsTab=btn("Shifts",()=>switchTab(false)),reviewTab=btn("Reviews",()=>switchTab(true));
            function activate(on){
                body.hidden=on;reviews.hidden=!on;
                shiftsTab.setAttribute("aria-pressed",String(!on));
                reviewTab.setAttribute("aria-pressed",String(on));
                if(on&&!reviews.textContent)showReviews(e,reviews);
            }
            tabs.append(shiftsTab,reviewTab);detail.append(tabs);activate(reviewEvent===e.event_id);
            if(initialTarget&&reviewEvent===e.event_id){
                initialTarget=false;
                requestAnimationFrame(()=>{
                    reviewTab.focus({preventScroll:true});
                    tabs.scrollIntoView({block:"center"});
                });
            }
        }else reviews.hidden=true;
        detail.append(body,reviews);
        const header=el("div","line");
        const filled=e.shifts.reduce((n,s)=>n+s.assignments.length,0);
        const capacity=e.shifts.reduce((n,s)=>n+s.capacity,0);
        const summary=el("div","shift-summary");
        summary.append(el("h3","","Shifts"));
        if(capacity)summary.append(el("small","rh-text-secondary",filled+" of "+capacity+" places filled"));
        header.append(summary);
        if(editable) header.append(btn("＋ Add shift",()=>shiftForm(e),"primary"));
        body.append(header);
        if(capacity){
            const bar=el("progress","event-progress");
            bar.max=capacity;bar.value=filled;if(filled>=capacity)bar.classList.add("full");bar.setAttribute("aria-label","Total event staffing");body.append(bar);
        }
        if(!e.shifts.length) body.append(el("p","sub","No shifts scheduled."));
        for(const s of e.shifts) {
            const card=el("section","shift"), line=el("div","line"), actions=el("div","actions");
            const n=s.assignments.length;
            const title=el("strong","",times(s));
            title.className="shift-time";
            title.prepend(window.rhIcon("clock"));
            title.append(el("small","rh-text-secondary",n+" of "+s.capacity+" assigned"));
            const toggle=btn("",()=>{if(expanded.has(s.shift_id))expanded.delete(s.shift_id);else expanded.add(s.shift_id);sync();});
            toggle.className="shift-toggle";
            const caret=el("span","shift-caret");
            toggle.append(caret,title);
            const team=el("div","team");
            team.id="team-"+s.shift_id;
            toggle.setAttribute("aria-controls",team.id);
            function sync(){
                const on=expanded.has(s.shift_id);
                toggle.setAttribute("aria-expanded",String(on));
                team.hidden=!on;
                actions.hidden=!on;
                caret.setAttribute("aria-hidden","true");
                toggle.title=on?"Collapse shift":"Expand shift";
            }
            sync();
            line.append(toggle,actions);
            if(editable&&n)actions.append(btn("Attendance",()=>attendance(e,s)));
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
            if(n>=s.capacity)meter.classList.add("full");
            meter.setAttribute("aria-label","Shift occupancy");
            card.append(line,meter);
            if(s.targetSkills?.length){
                const tags=el("div","shift-tags");
                for(const skill of s.targetSkills)tags.append(el("span","rh-badge rh-badge-primary",skill.skill_name));
                card.append(tags);
            }
            if(!n) team.append(el("span","rh-text-secondary","No volunteers assigned."));
            for(const a of s.assignments) {
                const row=el("div","line roster"), v=a.volunteer;
                const person=el("div","person");
                person.title="Volunteer #"+v.volunteer_id;
                person.append(el("span","rh-avatar",(v.first_name[0]+v.last_name[0]).toUpperCase()),el("span","",name(v)));
                if(v.status!=="active") person.append(el("span","rh-badge rh-badge-danger","Inactive"));
                row.append(person);
                if(editable)person.append(el("span","rh-badge rh-badge-"+(a.arrival_ms?"success":"neutral"),
                    a.departure_ms?"Checked out":a.arrival_ms?"Checked in":s.hours?.some(h=>h.volunteer_id===v.volunteer_id&&+h.hours>0)?"Hours recorded":"Assigned"));
                if(e.status==="completed"){
                    const recorded=s.hours?.some(h=>h.volunteer_id===v.volunteer_id&&Number(h.hours)>0);
                    const beirut=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Beirut",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
                    if(a.arrival_ms){
                        const arrival=beirut.format(new Date(Number(a.arrival_ms)));
                        const late=arrival>e.event_date+" "+s.start_time.slice(0,5);
                        person.append(el("span","rh-badge rh-badge-"+(late?"warning":"primary"),late?"Late":"On time"));
                    }else if(recorded){
                        person.append(el("span","rh-badge rh-badge-primary","Present · hours"));
                    }else if(a.absent_at||beirut.format(new Date())>=e.event_date+" "+s.end_time.slice(0,5)){
                        const marked=Boolean(a.absent_at);
                        person.append(el("span","rh-badge rh-badge-"+(marked?"danger":"neutral"),marked?"Absent":"Unverified"));
                        row.append(btn(marked?"Undo absence":"Mark absent",()=>{
                            open(marked?"Undo confirmed absence?":"Confirm absence?");
                            form.append(el("strong","",name(v)+" · "+e.title),el("p","",format(e)+" · "+times(s)),
                                el("p","",marked?"This returns the assignment to unverified. You can then record hours.":"Only confirm if you know the volunteer missed the shift. A missing scan alone is insufficient."));
                            save(marked?"Undo absence":"Confirm absence",()=>api.put("/api/attendance-mark/"+a.assignment_id,{absent:!marked}),!marked);
                        }));
                    }
                }
                if(a.arrival_ms){
                    const clock=x=>new Date(Number(x)).toLocaleTimeString("en-GB",{timeZone:"Asia/Beirut",hour:"2-digit",minute:"2-digit",second:"2-digit"});
                    row.append(el("small","rh-text-secondary","In "+clock(a.arrival_ms)+(a.departure_ms?" · Out "+clock(a.departure_ms):"")));
                    if(a.departure_ms){
                        const hours=((Number(a.departure_ms)-Number(a.arrival_ms))/3600000).toFixed(2);
                        const logged=s.hours?.find(h=>h.volunteer_id===v.volunteer_id);
                        if(logged)row.append(el("small","",logged.hours+" h recorded"));
                        else if(Number(hours)>0)row.append(btn("Approve "+hours+" h",()=>{
                            open("Record attendance hours");
                            form.append(el("p","",name(v)+" · "+hours+" h of elapsed attendance. For corrections use Review hours."));
                            save("Record hours",()=>api.post("/api/hours",{hours,volunteer_id:v.volunteer_id,shift_id:s.shift_id,hours_date:e.event_date}));
                        }));
                        else row.append(el("small","","Under 0.01 h"));
                    }
                }
                if(e.status!=="cancelled"&&e.event_date<=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Beirut"}).format(new Date())){
                    const link=el("a","rh-btn rh-btn-secondary rh-btn-sm","Review hours");
                    link.href="/hours?volunteer_id="+v.volunteer_id+"&shift="+s.shift_id+"&day="+e.event_date;
                    row.append(link);
                }
                if(!a.arrival_ms&&e.status!=="completed") row.append(btn("Remove",()=>{
                    open("Remove volunteer?");
                    form.append(el("p","",name(v)+" · "+e.title+" · "+times(s)));
                    save("Remove",()=>api.delete(roster(e,s)+"/"+v.volunteer_id),true);
                },"ghost remove"));
                const links=[...row.querySelectorAll("a,button")].filter(x=>!x.textContent.startsWith("Approve "));
                if(links.length){
                    const showActions=()=>{
                        open("Volunteer actions");
                        form.append(el("strong","",name(v)),el("p","",e.title+" · "+times(s)));
                        for(const x of links){
                            if(x.tagName==="A")form.append(x);
                            else form.append(btn(x.textContent,()=>{
                                x.click();
                                parentScreen=showActions;
                                back.hidden=false;
                            },x.classList.contains("remove")?"ghost remove":"secondary"));
                        }
                        form.append(btn("Back to shift",close));
                    };
                    const more=btn("•••",showActions);
                    more.setAttribute("aria-label","Actions for "+name(v));
                    links.forEach(x=>x.remove());row.append(more);
                }
                team.append(row);
            }
            card.onclick=ev=>{
                if(!ev.target.closest("button,a,.team,.actions")&&!window.getSelection()?.toString())toggle.click();
            };
            card.append(team);
            body.append(card);
        }
    }
    async function load(){
        const token=++generation;
        try {
            const response=await api.get(base);
            if(token!==generation) return;
            events=response.data.sort((a,b)=>Number(state(b)==="upcoming")-Number(state(a)==="upcoming"));
            refreshRequests();
            render();
            if(initialTarget){
                initialTarget=false;
                $("detail").prepend(el("p","sub","This review is no longer available."));
            }
        } catch(err) {
            if(token===generation) {
                events=[];
                $("list").replaceChildren();
                $("detail").replaceChildren(el("p","sub",err.message),btn("Retry",load));
            }
        }
    }
    function close(){if(!busy) dialog.close();}
    let requestVersion=0,requestRows=[];
    window.addEventListener("focus",()=>{if(!dialog.open&&!busy)refreshRequests();});
    async function refreshRequests(){
        const target=$("cancellations"),token=++requestVersion;
        try{
            const rows=(await api.get("/api/cancellations")).data;
            if(token!==requestVersion)return;
            requestRows=rows;
            const pending=rows.filter(x=>x.status==="pending");
            requests.textContent="Cancellation requests · "+pending.length;
            requests.classList.toggle("pending-requests",pending.length>0);
            const queue=el("details","request-queue"),history=el("details","decision-log");
            queue.open=true;
            history.open=Boolean(target.querySelector(".decision-log")?.open);
            const summary=el("summary");
            summary.hidden=true;
            queue.append(summary);
            const toolbar=el("div","line");
            toolbar.append(el("strong","",pending.length?"Awaiting your decision":"No requests awaiting review"),btn("Refresh",refreshRequests));
            queue.append(toolbar);
            history.append(el("summary","","Decision history ("+(rows.length-pending.length)+")"));
            target.replaceChildren(queue);
            for(const r of rows){
                const item=el("div","cancel-item"),actions=el("div","actions");
                const info=el("div");
                info.append(el("strong","",r.name+" · "+r.title),el("p","",format(r)+" · "+times(r)),el("p","",r.reason));
                if(r.status==="pending"){
                    actions.append(btn("Review request",()=>reviewRequest(r),"primary"));
                }else{
                    actions.append(el("strong","",cap(r.status)));
                    if(r.status==="approved"&&replacementShift(r))actions.append(btn("Find replacement",()=>suggest(r)));
                }
                item.id="request-"+r.assignment_id;
                item.append(info,actions);
                (r.status==="pending"?queue:history).append(item);
            }
            if(rows.length>pending.length)queue.append(history);
            if(focusRequest){
                const entry=$("request-"+focusRequest);
                focusRequest=0;
                target.hidden=false;
                requests.setAttribute("aria-expanded","true");
                if(!entry)queue.prepend(el("p","sub","This request is no longer available."));
                else{
                    if(history.contains(entry))history.open=true;
                    entry.classList.add("in-destination");
                    entry.tabIndex=-1;
                    entry.focus({preventScroll:true});
                    entry.scrollIntoView({block:"center"});
                }
            }
        }catch{if(token===requestVersion)target.replaceChildren(btn("Retry loading cancellation requests",refreshRequests));}
    }
    function replacementShift(r){
        const event=events.find(e=>e.event_id===r.event_id&&e.status==="upcoming");
        const shift=event?.shifts.find(s=>s.shift_id===r.shift_id);
        const local=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Beirut",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date());
        return shift&&event.event_date+" "+shift.start_time.slice(0,5)>local&&shift.assignments.length<shift.capacity?{event,shift}:null;
    }
    function suggest(r){
        const available=replacementShift(r);
        if(available)assign(available.event,available.shift,r.volunteer_id);
        else notify.error("The shift is no longer available.");
    }
    function reviewRequest(r){
        open("Review cancellation");
        const message=el("p"),actions=el("div","actions");
        message.setAttribute("role","status");
        form.append(el("strong","",r.name+" · "+r.title),el("p","",format(r)+" · "+times(r)),el("p","",r.reason),
            el("p","","Approval frees the place. Declining keeps the volunteer assigned. The decision is final."),actions,message);
        async function decide(status){
            if(busy)return;
            busy=true;
            const buttons=[...actions.querySelectorAll("button")];
            buttons.forEach(b=>b.disabled=true);
            message.textContent="Saving decision…";
            try{
                const {data}=await api.put("/api/cancellations/"+r.assignment_id,{status});
                const mail={sent:"Email accepted by Gmail.",failed:"Email failed. Contact the volunteer.",self:"Email sent to test inbox.",preview:"Email preview only.",skipped:"Email skipped."};
                message.className="decision-saved";
                actions.previousElementSibling.hidden=true;
                message.textContent=(status==="approved"?"Approved. The place is open. ":"Declined. The volunteer remains assigned. ")+(mail[data.mail]||"");
                actions.before(message);
                actions.replaceChildren();
                await load();
                actions.append(btn("Done",close));
                if(status==="approved"&&replacementShift(r)){
                    actions.append(btn("View ranked replacements",()=>{dialog.close();suggest(r);},"primary"));
                }
            }catch(err){message.textContent=err.message;buttons.forEach(b=>b.disabled=false);}
            finally{busy=false;}
        }
        actions.append(btn("Decline",()=>decide("rejected")),btn("Approve cancellation",()=>decide("approved"),"primary"));
    }
    function attendance(e,s){
        open("Shift attendance");
        const code=el("input","rh-input"),status=el("p"),result=el("div","actions"),video=el("video","scan-camera");
        code.placeholder="12-character pass code";code.maxLength=12;code.autocomplete="off";
        code.setAttribute("aria-label","Volunteer pass code");status.setAttribute("role","status");
        video.hidden=true;video.muted=true;video.playsInline=true;
        let stream,timer,closed=false,version=0;
        const camera=btn("Scan QR",start),lookup=btn("Check code",preview,"primary");
        function stop(){
            clearTimeout(timer);stream?.getTracks().forEach(track=>track.stop());
            stream=null;video.srcObject=null;video.hidden=true;camera.disabled=false;
        }
        dialog.addEventListener("close",()=>{closed=true;stop();},{once:true});
        const call=(value,action)=>api.post("/api/attendance/"+s.shift_id,{code:value,action});
        async function preview(){
            stop();
            const value=code.value.trim().toUpperCase(),token=++version;
            result.replaceChildren();
            status.className="pass-message";
            if(!/^[A-F0-9]{12}$/i.test(value)){warning("Enter all 12 characters from the pass. Use 0–9 and A–F.");code.focus();return;}
            status.textContent="Checking…";
            try{
                const {data}=await call(value,"preview");
                if(closed||version!==token)return;
                status.classList.add("verified");status.textContent="Check the volunteer’s name before confirming.";
                const label=data.action==="in"?"Check in":"Check out";
                result.append(el("strong","",data.name),btn(label,async()=>{
                    if(busy)return;
                    busy=true;camera.disabled=code.disabled=lookup.disabled=true;
                    result.replaceChildren();
                    try{
                        await call(value,data.action);
                        dialog.close();notify.success(label+" recorded for "+data.name);await load();
                    }catch(err){warning(err.message);}
                    finally{busy=false;camera.disabled=code.disabled=lookup.disabled=false;}
                },"primary"));
            }catch(err){if(version===token)warning(err.message);}
        }
        async function start(){
            const token=++version;
            result.replaceChildren();camera.disabled=true;status.className="pass-message";
            status.textContent="Point the camera at the volunteer’s QR code.";
            try{
                if(!window.jsQR)throw Error();
                const source=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
                if(closed||token!==version){source.getTracks().forEach(t=>t.stop());return;}
                stream=source;video.srcObject=source;video.hidden=false;await video.play();
                const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{willReadFrequently:true});
                function frame(){
                    if(!stream||closed||token!==version)return;
                    try{
                        canvas.width=560;canvas.height=Math.round(560*video.videoHeight/video.videoWidth);
                        ctx.drawImage(video,0,0,canvas.width,canvas.height);
                        const hit=window.jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
                        if(hit&&/^[A-F0-9]{12}$/i.test(hit.data)){code.value=hit.data;preview();return;}
                        timer=setTimeout(frame,180);
                    }catch{stop();status.textContent="Scan failed. Enter the code instead.";}
                }
                frame();
            }catch{if(version===token){stop();warning("Camera unavailable. Enter the code instead.");}}
        }
        code.oninput=()=>{version++;stop();result.replaceChildren();status.textContent="";};
        form.onsubmit=event=>{event.preventDefault();if(!busy)preview();};
        camera.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4h-4m-3-3v3m7-7v2"/></svg>Scan QR code';
        status.className="pass-message";
        const warning=text=>{status.className="pass-message pass-error";status.textContent=text;};
        result.classList.add("pass-result");
        form.append(el("strong","",e.title+" · "+times(s)),camera,video,el("span","pass-divider","or enter a pass code"),code,lookup,status,result);
    }
    async function showReviews(e,list){
        list.textContent="Loading reviews…";
        try{
            const {data}=await api.get(url(e)+"/reviews");
            if(!data.length){list.textContent="No reviews yet.";return;}
            const avg=data.reduce((n,x)=>n+Number(x.rating),0)/data.length;
            list.replaceChildren(el("strong","",avg.toFixed(1)+" / 5 · "+data.length+(data.length===1?" review":" reviews")));
            const counts=el("div","meta");
            for(const label of ["Positive","Mixed","Negative","Unclear"]){
                counts.append(el("span","tone "+label,label+" "+data.filter(r=>r.sentiment===label).length));
            }
            list.append(counts,el("p","","Tone is estimated from English comments only. Read the feedback alongside the rating."));
            for(const review of data){
                const item=el("article");
                item.append(el("strong","",review.rating+" / 5  "),el("span","tone "+review.sentiment,review.sentiment),el("p","",review.feedback));
                list.append(item);
            }
        }catch{list.textContent="Could not load reviews. Reselect the event to retry.";}
    }
    $("close").onclick=close;
    let parentScreen=null;
    function goBack(){
        if(busy)return;
        if(parentScreen)parentScreen();
        else close();
    }
    const back=btn("← Back",goBack);
    back.hidden=true;
    $("heading").before(back);
    dialog.oncancel=event=>{
        if(busy||parentScreen){event.preventDefault();goBack();}
    };
    function open(title){
        parentScreen=null;back.hidden=true;
        $("heading").textContent=title;
        form.replaceChildren();
        form.onsubmit=e=>e.preventDefault();
        form.onclick=form.onkeydown=form.oninput=dialog.onpointerdown=form.onfocusin=null;
        if(!dialog.open)dialog.showModal();
        dialog.scrollTop=0;
        $("close").focus({preventScroll:true});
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
        actions.append(btn("Cancel",goBack),submit);
        form.append(error,actions);
        form.oninput=()=>error.hidden=true;
        form.onsubmit=async event=>{
            event.preventDefault();
            if(busy) return;
            const data=Object.fromEntries(new FormData(form));
            const controls=[...form.elements,$("close"),back];
            const disabled=controls.map(c=>c.disabled);
            controls.forEach(c=>c.disabled=true);
            busy=true;
            try {
                const result=await operation(data);
                dialog.close();
                const mail=result?.data?.mail||{};
                const labels={preview:"preview only",self:"sent to test inbox",sent:"accepted by mail server",skipped:"skipped",failed:"failed"};
                const summary=Object.entries(mail).map(([key,n])=>n+" "+labels[key]).join(", ");
                const feedback="Schedule saved."+(summary?" Email • "+summary:"");
                if(mail.failed)notify.error(feedback);
                else notify.success(feedback);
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
    const places=new Map();
    function eventForm(e){
        open(e?"Edit event":"Create event");
        const eventTitle=field("Event title","title","text",e?.title);
        eventTitle.placeholder="e.g. Community food drive";
        const eventDate=field("Event date","event_date","date",e?.event_date);
        const pair=el("div","event-pair");form.prepend(pair);pair.append(eventTitle.parentElement,eventDate.parentElement);
        const [address,coords]=(e?.location||"").split(" | GPS: ");
        let point=coords||"";
        const venue=field("Meeting place (optional)","location","text",address,false);
        venue.placeholder="Venue, street and city";
        const bar=el("div","venue-bar"),preview=el("a","venue-link"),saved=el("select","rh-select");
        saved.setAttribute("aria-label","Reuse a previous location");
        saved.add(new Option("Previous locations",""));
        for(const value of new Set(events.map(x=>x.location).filter(Boolean))){
            const [label,p]=value.split(" | GPS: ");
            saved.add(new Option(label+(p?" · pinned":""),value));
        }
        preview.target="_blank";preview.rel="noopener noreferrer";
        const clearPin=btn("Remove pin",()=>{point="";refresh();});
        const choose=btn("Find on map",picker);
        function refresh(){
            const target=point||venue.value.trim();
            preview.hidden=!point;
            preview.href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(target);
            preview.textContent=point?"View pin ↗":"Search Google Maps ↗";
            clearPin.hidden=!point;
            choose.textContent=point?"Move pin":"Find on map";
        }
        saved.onchange=()=>{
            if(!saved.value)return;
            const [label,p]=saved.value.split(" | GPS: ");
            venue.value=label;point=p||"";saved.selectedIndex=0;refresh();
        };
        venue.oninput=()=>{point="";refresh();};
        if(saved.length>1)bar.append(saved);
        bar.append(choose,clearPin,preview);form.append(bar);refresh();
        function picker(){
            const pop=el("dialog","pin-picker"),head=el("div","venue-bar"),foot=el("div","venue-bar");
            pop.setAttribute("aria-label","Choose meeting point");
            const title=el("h2","","Choose meeting point"),canvas=el("div","pin-canvas");
            const label=el("input","rh-input");label.value=venue.value;label.maxLength=120;
            label.placeholder="Meeting point name, e.g. Main entrance, USJ";label.setAttribute("aria-label","Meeting point name");
            const hint=el("small","","Search for a venue or tap the map. Drag the pin to the entrance.");
            hint.setAttribute("role","status");
            const query=el("input","rh-input"),results=el("div","place-results");
            query.type="search";query.placeholder="Search Lebanon, e.g. ABC Achrafieh";
            query.setAttribute("aria-label","Find a place in Lebanon");query.value=label.value;query.maxLength=150;
            const search=btn("Search",lookup,"primary");
            const credit=el("small","","Search via Photon · © OpenStreetMap contributors");
            let active;
            function reset(){
                active?.abort();active=null;results.replaceChildren();search.disabled=false;
            }
            query.oninput=reset;
            query.onkeydown=ev=>{if(ev.key==="Enter"){ev.preventDefault();if(!search.disabled)lookup();}};
            async function lookup(){
                const term=query.value.trim();
                if(term.length<2){hint.textContent="Enter a venue, street or town.";query.focus();return;}
                reset();search.disabled=true;
                const controller=active=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
                hint.textContent="Searching Lebanon…";
                try{
                    const key=term.toLowerCase();
                    if(!places.has(key)){
                        const params=new URLSearchParams({q:term,countrycode:"LB",limit:5,lang:"en"});
                        const response=await fetch("https://photon.komoot.io/api/?"+params,{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"});
                        if(!response.ok)throw Error();
                        const {features}=await response.json();
                        if(!Array.isArray(features))throw Error();
                        if(places.size>=40)places.delete(places.keys().next().value);
                        places.set(key,features);
                    }
                    if(active!==controller)return;
                    for(const f of places.get(key)){
                        const p=f.properties||{},xy=f.geometry?.coordinates;
                        if(!Array.isArray(xy)||!Number.isFinite(xy[0])||!Number.isFinite(xy[1])||Math.abs(xy[1])>90||Math.abs(xy[0])>180)continue;
                        const parts=[...new Set([p.name,[p.housenumber,p.street].filter(Boolean).join(" "),p.locality,p.city,p.state].filter(Boolean))];
                        if(!parts.length)continue;
                        const select=btn("",()=>{
                            label.value=parts.join(", ").slice(0,120);
                            query.value=parts[0];place([xy[1],xy[0]],true);
                        });
                        select.append(el("strong","",parts[0]),el("small","",parts.slice(1).join(", ")||"Lebanon"));results.append(select);
                    }
                    hint.textContent=results.childElementCount?"Choose a result to position the pin.":"No matches. Try the street or neighbourhood, or tap the map.";
                }catch{if(active===controller)hint.textContent="Search unavailable. Tap the map to place a pin.";}
                finally{clearTimeout(timer);if(active===controller){active=null;search.disabled=false;}}
            }
            const use=btn("Use this location",()=>{
                if(!label.value.trim()){label.focus();hint.textContent="Name this meeting point so volunteers know where to meet.";return;}
                point=draft;venue.value=label.value.trim();refresh();pop.close();
            },"primary");
            head.append(query,search);foot.append(btn("Cancel",()=>pop.close()),use);
            const addressField=el("label","place-address","Meeting point shown to volunteers");addressField.append(label);
            pop.append(title,head,results,canvas,hint,addressField,foot,credit);document.body.append(pop);pop.showModal();
            query.focus();query.select();
            let map,marker,draft="";
            use.disabled=true;
            function place(xy,center){
                reset();
                draft=xy.map(n=>n.toFixed(6)).join(",");
                if(map){
                    if(center)map.setView(xy,17,{animate:false});
                    if(marker)marker.setLatLng(xy);
                    else{
                        marker=L.marker(xy,{draggable:true}).addTo(map);
                        marker.on("dragend",()=>{const p=marker.getLatLng().wrap();place([p.lat,p.lng]);});
                    }
                }
                use.disabled=false;hint.textContent=map?"Pin selected. Drag it to adjust the meeting point.":"Pin selected.";
            }
            pop.onclose=()=>{reset();map?.remove();pop.remove();};
            if(window.L){
                map=L.map(canvas,{zoomAnimation:false,fadeAnimation:false}).setView([33.89,35.51],13);
                L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
                map.on("click",({latlng})=>place([latlng.lat,latlng.wrap().lng]));
            }else{canvas.hidden=true;hint.textContent="Map unavailable. Search to choose a venue.";}
            if(point)place(point.split(",").map(Number),true);
        }
        field("Description (optional)","description","textarea",e?.description,false,5000);
        const status=field("Status","status","select");
        for(const s of ["upcoming","completed","cancelled"]) status.add(new Option(cap(s),s));
        status.value=e?.status||"upcoming";
        if(e)form.append(el("p","","Cancelling preserves the roster and releases time conflicts. Completed rosters are read-only."));
        save(e?"Save changes":"Create event",async data=>{

            if(point)data.location=(data.location.trim()||"Meeting point")+" | GPS: "+point;
            if(data.location.length>150)throw Error("Shorten the address to leave space for the map pin.");
            const response=e?await api.put(url(e),data):await api.post(base,data);
            current=response.data.event_id;
            history.replaceState(null,"","/events?id="+current);
            return response;
        });
    }
    function shiftTimes(s){
        const row=el("div","time-row"), hint=el("p","time-hint"), picker=el("div","digit-picker");
        hint.setAttribute("role","status");
        hint.id="time-feedback";
        picker.hidden=true;
        let owner;
        const pad=n=>String(n).padStart(2,"0");
        const fields=[];
        function hide(){
            owner?.setAttribute("aria-expanded","false");
            owner=null;
            picker.hidden=true;
        }
        function part(group,label,minute,value){
            const slot=el("div","time-part"),input=el("input");
            const title=label+(minute?" minute":" hour");
            Object.assign(input,{type:"text",inputMode:"numeric",maxLength:2,required:true,placeholder:minute?"MM":"HH",value:value||"",autocomplete:"off"});
            input.setAttribute("aria-label",title);
            input.setAttribute("aria-describedby",hint.id);
            const toggle=btn("",show);
            toggle.className="pick-digit";
            toggle.setAttribute("aria-label","Choose "+title.toLowerCase());
            toggle.setAttribute("aria-expanded","false");
            function show(){
                if(owner===toggle){hide();return;}
                hide();
                owner=toggle;
                toggle.setAttribute("aria-expanded","true");
                picker.replaceChildren(el("strong","",title));
                picker.hidden=false;
                for(let i=0;i<(minute?60:24);i+=minute?5:1){
                    const b=btn(pad(i),()=>{
                        input.value=pad(i);hide();input.focus();input.select();
                        input.dispatchEvent(new Event("input",{bubbles:true}));
                    });
                    b.className="digit-option";
                    b.setAttribute("aria-pressed",String(input.value!==""&&+input.value===i));
                    picker.append(b);
                }
                (picker.querySelector('[aria-pressed="true"]')||picker.querySelector("button")).focus();
            }
            input.onfocus=()=>input.select();
            input.oninput=()=>{hide();validate();};
            input.onblur=()=>{if(/^\d$/.test(input.value))input.value=pad(input.value);validate();};
            input.onkeydown=ev=>{if(ev.key==="ArrowDown"){ev.preventDefault();show();}};
            slot.append(input,toggle);group.append(slot);fields.push(input);
        }
        for(const [label,value] of [["Start",s?.start_time],["End",s?.end_time]]){
            const group=el("fieldset","time-group");
            group.append(el("legend","",label));
            const digits=el("div","time-digits");
            part(digits,label,false,value?.slice(0,2));digits.append(el("b","",":"));
            part(digits,label,true,value?.slice(3,5));
            group.append(digits);row.append(group);
        }
        const capacity=field("Capacity","capacity","number",s?.capacity||1);
        capacity.min=Math.max(1,s?.assignments.length||0);
        row.append(capacity.parentElement);
        row.append(picker);
        form.append(row,hint);
        dialog.onpointerdown=ev=>{if(owner&&!picker.contains(ev.target)&&!ev.target.closest(".pick-digit"))hide();};
        form.onfocusin=ev=>{if(owner&&!picker.contains(ev.target)&&ev.target!==owner)hide();};
        form.onclick=ev=>{if(!picker.contains(ev.target)&&!ev.target.closest(".pick-digit"))hide();};
        form.onkeydown=ev=>{
            if(!owner)return;
            if(ev.key==="Escape"||ev.key==="Tab"){
                const trigger=owner;
                if(ev.key==="Escape")ev.preventDefault();
                hide();trigger.focus();
            }
        };
        function validate(){
            const values=fields.map(x=>x.value);
            let error="";
            fields.forEach((x,i)=>{
                const invalid=x.value!==""&&(!/^\d{1,2}$/.test(x.value)||+x.value>(i%2?59:23));
                x.setCustomValidity(invalid?"Enter "+(i%2?"00–59 minutes.":"00–23 hours."):"");
                if(invalid&&!error)error=x.validationMessage;
            });
            const duration=60*(+values[2]-values[0])+(+values[3]-values[1]);
            const ready=values.every(Boolean);
            if(!error&&ready&&duration<=0){
                error="End time must be after start time on the same day.";
                fields[2].setCustomValidity(error);
            }
            hint.classList.toggle("invalid",!!error);
            hint.textContent=error||(ready?"Duration · "+(Math.floor(duration/60)?Math.floor(duration/60)+" h ":"")+(duration%60?duration%60+" min":"")+" · Beirut time":"24-hour Beirut time · Choose a value or type exact minutes.");
            return ready&&!error?{start_time:pad(values[0])+":"+pad(values[1]),end_time:pad(values[2])+":"+pad(values[3])}:null;
        }
        validate();
        return validate;
    }
    async function shiftForm(e,s){
        open(s?"Edit shift":"Add shift");
        form.append(el("p","",e.title+" · "+format(e)));
        const readTimes=shiftTimes(s);
        const section=el("fieldset","target-skills"),caption=el("legend","","Skills needed");
        const search=el("input","rh-input");
        search.type="search";search.placeholder="Search optional skills";search.setAttribute("aria-label","Search shift skills");
        search.onkeydown=ev=>{if(ev.key==="Enter")ev.preventDefault();};
        section.append(caption,search);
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
            const empty=el("p","","No matching skills.");
            empty.hidden=true;section.append(empty);
            const count=()=>caption.textContent="Skills needed · "+options.querySelectorAll(":checked").length+" selected";
            options.onchange=count;count();
            search.oninput=()=>{
                const term=search.value.trim().toLowerCase();
                for(const label of options.children)label.hidden=!label.textContent.toLowerCase().includes(term);
                empty.hidden=!data.length||!!options.querySelector("label:not([hidden])");
            };
            save(s?"Save shift":"Add shift",data=>{
                const times=readTimes();
                if(!times)throw Error("Check the start and end times.");
                Object.assign(data,times);
                data.capacity=Number(data.capacity);
                data.skill_ids=[...options.querySelectorAll("input:checked")].map(i=>Number(i.value));
                return s?api.put(shifts(e)+"/"+s.shift_id,data):api.post(shifts(e),data);
            });
        }catch(err){options.textContent=err.message+" Reopen to retry.";}
    }
    async function assign(e,s,exclude){
        open(exclude?"Choose a replacement":"Assign volunteer");
        const heading=el("p","",e.title+" · "+format(e)+" · "+times(s));
        const loading=el("p","","Checking availability and skills…");
        form.append(heading,loading);
        try{
            const {data:{targets,people:allPeople}}=await api.get(shifts(e)+"/"+s.shift_id+"/suggestions");
            if(!dialog.open||!form.contains(loading))return;
            loading.remove();
            const unavailable=new Set(requestRows.filter(r=>r.status==="approved"&&r.shift_id===s.shift_id).map(r=>r.volunteer_id));
            const people=allPeople.filter(p=>!exclude||(p.volunteer_id!==exclude&&!unavailable.has(p.volunteer_id)));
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
                        choice.textContent="Selected · "+p.name+(p.state==="Unknown"?" · Confirm availability with them.":" · Available for this shift");
                    });
                    row.className="match-row";row.setAttribute("aria-pressed","false");
                    const title=el("span","match-title");
                    title.append(el("strong","",p.name),el("strong","score",p.score+"/100"));
                    row.append(title,el("small","",p.email),el("span",p.state==="Available"?"known":"",p.state==="Unknown"?"Availability unknown":"Available"));
                    title.lastChild.classList.add(p.score>=75?"high":p.score>=50?"medium":"low");
                    const missing=targets.filter(t=>!p.matched.includes(t));
                    if(p.matched.length)row.append(el("small","matched","Matched · "+p.matched.join(", ")));
                    if(missing.length)row.append(el("small","missing","Missing · "+missing.join(", ")));
                    row.append(el("small","",p.experience+" relevant past shifts · "+p.load+" shifts in 7 days"));
                    choices.append(row);
                }
            }
            search.addEventListener("input",draw);draw();
        }catch(err){if(form.contains(heading))heading.textContent=err.message;loading.remove();}
    }
    if(query.get("status")==="upcoming")$("status").value="Upcoming";
    $("create").onclick=()=>eventForm();
    $("search").oninput=()=>{dayFilter="";render();};
    $("status").onchange=()=>{dayFilter="";render();};
    load();
    if(query.get("new")==="1"){
        history.replaceState(null,"","/events");
        eventForm();
    }
})();
