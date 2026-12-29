"use strict";
(()=>{
    const $=id=>document.getElementById(id),root=$("portal"),api=window.RoundhouseAPI;
    const el=(tag,text="",cls="")=>window.RoundhouseUI.item(tag,cls,text);
    const box=(cls,...children)=>{
        const node=el("div","",cls);
        node.append(...children);
        return node;
    };
    const note=text=>el("p",text,"note");
    const zone="Asia/Beirut";
    const format=value=>new Date(value.length===10?value+"T12:00:00Z":value)
        .toLocaleDateString("en-GB",{timeZone:zone,day:"numeric",month:"short",year:"numeric"});
    const page=location.pathname.replace(/\/$/,"").split("/").pop();
    const time=s=>s.start_time.slice(0,5)+" – "+s.end_time.slice(0,5);
    const sum=rows=>rows.reduce((total,r)=>total+Math.round(Number(r.hours)*100),0)/100+" h";
    function link(text,path){
        const a=el("a",text);
        a.href="/volunteer/"+path;
        return a;
    }
    function header(title,description){
        document.title=title+" | Roundhouse Volunteer Hub";
        root.replaceChildren(box("rh-page-header",box("",el("h1",title,"rh-page-title"),el("p",description,"rh-page-description"))));
    }
    function card(title,control){
        const heading=box("rh-card-header",el("h2",title,"rh-card-title"));
        if(control)heading.append(control);
        const body=box("");
        return {view:box("rh-card",heading,body),body};
    }
    async function reviewPanel(){
        const panel=card("Event reviews");
        panel.view.classList.add("review-panel");
        root.append(panel.view);
        panel.body.append(note("Loading reviews…"));
        try{
            const {data}=await api.get("/api/portal/reviews");
            panel.body.replaceChildren();
            if(!data.length)add(panel.body,note("Once staff mark an event completed and record your shift hours, you can review it here."));
            const pending=data.filter(x=>!x.rating).length;
            if(data.length)panel.body.append(el("div",pending+" awaiting feedback · "+(data.length-pending)+" submitted","review-count"));
            for(const entry of data.sort((a,b)=>Boolean(a.rating)-Boolean(b.rating))){
                const row=el("article");
                panel.body.append(row);
                function draw(saved=false){
                    const section=el("details"),summary=el("summary",entry.title+" · "+format(entry.event_date)),editor=el("form");
                    summary.append(el("span",entry.rating?entry.rating+"/5 · Edit review":"Write a review"));
                    row.classList.toggle("submitted",Boolean(entry.rating));
                    const rating=el("fieldset","","review-stars"),feedback=el("textarea","","rh-input");
                    rating.append(el("legend","Overall rating"));
                    const output=el("span","","star-value");
                    function paint(n){
                        output.textContent=n?n+" / 5":"Choose a rating";
                        [...rating.querySelectorAll("label")].forEach((label,i)=>label.classList.toggle("lit",i<n));
                    }
                    for(let i=1;i<=5;i++){
                        const star=el("label"),radio=el("input");
                        radio.type="radio";radio.name="score";radio.value=i;radio.required=true;
                        radio.checked=Number(entry.rating)===i;
                        radio.setAttribute("aria-label",i+" out of 5");
                        radio.onchange=()=>paint(i);
                        star.append(radio,el("span","★"));rating.append(star);
                    }
                    rating.append(output);paint(Number(entry.rating));
                    editor.append(rating);
                    feedback.required=true;
                    feedback.rows=4;feedback.maxLength=1000;feedback.value=entry.feedback||"";
                    feedback.placeholder="What went well? What could we improve?";
                    const submit=el("button",entry.rating?"Save changes":"Submit review","rh-btn rh-btn-primary");
                    const status=note("");
                    status.setAttribute("role","status");
                    for(const [title,input] of [["Your feedback",feedback]]){
                        const label=el("label",title);label.append(input);editor.append(label);
                    }
                    editor.append(note("Staff can read your comment. A local model estimates its tone in English. Please leave out personal details."),submit,status);
                    editor.onsubmit=async event=>{
                        event.preventDefault();
                        if(!feedback.value.trim()){status.textContent="Please enter a comment.";return;}
                        submit.disabled=true;status.textContent="Saving…";
                        try{
                            const response=await api.put("/api/portal/reviews/"+entry.event_id,{rating:Number(editor.elements.score.value),feedback:feedback.value});
                            Object.assign(entry,response.data);draw(true);
                            const left=data.filter(x=>!x.rating).length;
                            panel.body.querySelector(".review-count").textContent=left+" awaiting feedback · "+(data.length-left)+" submitted";
                            panel.body.append(row);row.querySelector("summary").focus();
                        }catch(error){status.textContent=error.message||"Could not save review.";submit.disabled=false;}
                    };
                    section.append(summary,editor);
                    row.replaceChildren(section);
                    if(saved){row.append(note("Review saved. Thank you!"));summary.focus();}
                }
                draw();
            }
        }catch{panel.body.replaceChildren(note("Could not load reviews. Refresh to try again."));}
    }
    function add(body,...nodes){
        const row=el("article");
        row.append(...nodes);
        body.append(row);
    }
    function stats(...pairs){
        root.append(box("stats",...pairs.map(([title,value])=>{
            const icon=title==="Upcoming shifts"?"calendar":title==="Days volunteered"?"volunteers":title==="This month"?"calendar":"clock";
            return box("rh-card rh-card-body metric",window.rhIcon(icon),el("span",title),el("strong",value));
        })));
    }
    function search(label){
        const input=el("input","","rh-input");
        input.type="search";
        input.placeholder=label;
        input.setAttribute("aria-label",label);
        return input;
    }
    function feed(compact){
        const field=search("Search announcements");
        const panel=card(compact?"Announcements":"Team updates",compact?link("View all →","announcements"):field);
        panel.body.append(note("Loading announcements…"));
        api.get("/api/announcements").then(({data})=>{
            const draw=()=>{
                panel.body.replaceChildren();
                const term=field.value.trim().toLowerCase();
                const matches=data.filter(p=>[p.title,p.message,p.creator?.name].some(x=>x?.toLowerCase().includes(term)));
                if(!matches.length)add(panel.body,note(term?"No matching updates.":"No announcements yet."));
                for(const p of compact?matches.slice(0,3):matches){
                    const title=compact?link(p.title,"announcements#post-"+p.announcement_id):el("strong",p.title);
                    add(panel.body,title,note((p.creator?.name||"Staff")+" · "+format(p.created_at)),
                        el("p",compact&&p.message.length>150?p.message.slice(0,150)+"…":p.message,"copy"));
                    panel.body.lastChild.id="post-"+p.announcement_id;
                }
            };
            field.oninput=draw;
            draw();
            if(/^#post-\d+$/.test(location.hash))$(location.hash.slice(1))?.scrollIntoView({block:"center"});
        }).catch(()=>panel.body.replaceChildren(note("Unable to load announcements. Refresh to retry.")));
        return panel.view;
    }
    async function availabilityPage(){
        const loading=note("Loading your hours…");
        root.append(loading);
        try{
            const {data}=await api.get("/api/portal/availability");
            const weekly=card("Weekly hours"),exceptions=card("Days off");
            const form=el("form","","availability-form");
            const grid=box("split",weekly.view,exceptions.view);
            const status=note("");
            status.setAttribute("role","status");
            const submit=el("button","Save availability","rh-btn rh-btn-primary");
            submit.type="submit";
            const fields=el("fieldset","","week-fields");
            fields.append(el("legend","Choose the days you can work. Leave all days off to mark your weekly schedule as unknown.","note"));
            weekly.body.append(fields);
            const rows=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map((name,index)=>{
                const weekday=index+1,entry=data.weekly.find(w=>w.weekday===weekday);
                const label=el("label"),check=el("input");
                check.type="checkbox";check.checked=!!entry;
                label.append(check,document.createTextNode(name));
                function timeInput(value,hint){
                    const input=el("input","","rh-input");
                    input.type="time";input.value=value;input.required=true;
                    input.setAttribute("aria-label",name+" "+hint);
                    return input;
                }
                const from=timeInput(entry?.start_time||"09:00","start"),to=timeInput(entry?.end_time||"17:00","end");
                const times=box("week-times",from,el("span","–"),to);
                const off=el("span","Off","note");
                const draw=()=>{
                    times.hidden=from.disabled=to.disabled=!check.checked;
                    off.hidden=check.checked;
                };
                check.onchange=draw;draw();
                fields.append(box("week-row",label,times,off));
                return {check,weekday,from,to};
            });
            const dates=new Set(data.dates);
            const input=el("input","","rh-input");input.type="date";input.setAttribute("aria-label","Unavailable date");
            const addDate=el("button","Add date","rh-btn rh-btn-secondary");addDate.type="button";
            const list=box("off-dates");
            function drawDates(){
                list.replaceChildren();
                if(!dates.size)list.append(note("No days off selected."));
                for(const d of [...dates].sort()){
                    const remove=el("button","Remove","rh-btn rh-btn-sm rh-btn-secondary");
                    remove.type="button";remove.setAttribute("aria-label","Remove "+d);
                    remove.onclick=()=>{dates.delete(d);drawDates();status.textContent="Unsaved changes";};
                    list.append(box("week-row",el("span",format(d)),remove));
                }
            }
            addDate.onclick=()=>{
                if(!input.value){input.focus();status.textContent="Choose a date first.";return;}
                dates.add(input.value);input.value="";drawDates();status.textContent="Unsaved changes";
            };
            input.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();addDate.click();}};
            drawDates();
            exceptions.body.append(box("off-content",note("These dates override weekly hours."),box("week-times",input,addDate),list,
                note("Changes apply to new assignments. Contact staff about any existing shifts you cannot attend.")));
            form.append(grid,box("availability-save",status,submit));
            form.oninput=()=>{status.textContent="Unsaved changes";};
            form.onsubmit=async ev=>{
                ev.preventDefault();
                if(submit.disabled)return;
                const weekly=[];
                for(const {weekday,check,from,to} of rows)if(check.checked){
                    if(from.value>=to.value){status.textContent="End time must be after start time.";to.focus();return;}
                    weekly.push({weekday,start_time:from.value,end_time:to.value});
                }
                if(input.value)addDate.click();
                const enabled=[...form.elements].filter(c=>!c.disabled);
                enabled.forEach(c=>c.disabled=true);
                status.textContent="Saving…";
                try{
                    await api.put("/api/portal/availability",{weekly,dates:[...dates].sort()});
                    status.textContent="Availability saved.";
                    window.RoundhouseNotify.success("Availability saved.");
                }catch(err){status.textContent=err.message;}
                finally{enabled.forEach(c=>c.disabled=false);}
            };
            loading.replaceWith(form);
        }catch(err){loading.textContent=err.message+" Refresh to retry.";}
    }
    function render({profile:v,shifts,hours},calendar){
        const name=v.first_name+" "+v.last_name;
        $("rh-user-name").textContent=name;
        $("rh-user-avatar").textContent=(v.first_name[0]+v.last_name[0]).toUpperCase();
        const now=new Date(),today=now.toLocaleDateString("sv-SE",{timeZone:zone});
        const clock=now.toLocaleTimeString("en-GB",{timeZone:zone,hourCycle:"h23"});
        const start=s=>s.event.event_date+s.start_time;
        const status=s=>s.event.status==="cancelled"?"Cancelled":s.event.status==="completed"||
            s.event.event_date+s.end_time<=today+clock?"Past":start(s)<=today+clock?"In progress":"Upcoming";
        shifts.sort((a,b)=>start(a).localeCompare(start(b)));
        const active=shifts.filter(s=>["Upcoming","In progress"].includes(status(s)));
        function showShifts(body,list){
            body.replaceChildren();
            if(!list.length)add(body,note("No shifts in this view."));
            for(const s of list){
                const e=s.event,state=status(s);
                const color={"Cancelled":"danger","Past":"neutral","In progress":"success","Upcoming":"primary"}[state];
                const date=new Date(e.event_date+"T12:00:00Z");
                const tile=box("date-tile",el("span",date.toLocaleDateString("en-GB",{month:"short",timeZone:zone})),el("strong",e.event_date.slice(-2)));
                const details=box("shift-details",box("line",el("strong",e.title),el("span",state,"rh-badge rh-badge-"+color)),
                    el("span",format(e.event_date)+" · "+time(s)),note(e.location?.split(" | GPS: ")[0]||"Location pending"));
                if(["Upcoming","In progress"].includes(state)){
                    const actions=box("shift-links");
                    function action(title,url,file){
                        const a=el("a",title,"rh-btn rh-btn-secondary rh-btn-sm");
                        a.href=url;
                        if(file)a.download=file;
                        else {a.target="_blank";a.rel="noopener noreferrer";}
                        actions.append(a);
                    }
                    if(e.location)action("Directions","https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(e.location.split(" | GPS: ").pop()));
                    if(!calendar.connected&&s.calendar?.startsWith("https://calendar.google.com/"))action("Add to Google Calendar",s.calendar);
                    if(calendar.connected)actions.append(note(calendar.problem?"Check calendar in My Profile":"Calendar sync enabled"));
                    if(actions.childElementCount)details.append(actions);
                }
                if(page==="shifts"&&e.status==="upcoming"){
                    const pass=el("button","Show attendance QR","rh-btn rh-btn-secondary rh-btn-sm");
                    pass.type="button";
                    const area=box("pass-area");
                    pass.onclick=async()=>{
                        pass.disabled=true;
                        area.replaceChildren(note("Preparing pass…"));
                        try{
                            const {data}=await api.post("/api/portal/pass/"+s.shift_id,{});
                            const image=el("img");image.src=data.image;image.alt="Attendance QR";
                            const hide=el("button","Hide pass","rh-btn rh-btn-secondary rh-btn-sm");
                            hide.type="button";hide.onclick=()=>area.replaceChildren();
                            area.replaceChildren(el("strong",data.action==="in"?"Check in":"Check out"),image,
                                el("code",data.code),note("Show staff this pass. Valid for five minutes and one confirmation."),hide);
                            setTimeout(()=>{if(area.contains(image))area.replaceChildren(note("Pass expired. Request a new one."));},300000);
                        }catch(error){area.replaceChildren(note(error.message));}
                        finally{pass.disabled=false;pass.textContent="Request attendance QR";}
                    };
                    details.append(pass,area);
                }
                add(body,box("shift-preview",tile,details));
                if(e.description&&page==="shifts")details.append(note(e.description));
            }
        }
        if(page==="availability"){
            header("Availability","Set your usual hours and days off in Beirut local time.");
            availabilityPage();
        }else if(page==="profile"){
            header("My Profile","Contact a staff member to correct your details or update your skills.");
            const profile=card("Personal details"),skills=card("My skills");
            profile.body.append(box("profile-head",window.RoundhouseUI.avatar(v),box("",el("strong",name),note("Volunteer"))));
            for(const [key,value] of [["Email",v.email],["Phone",v.phone],["Registered",format(v.created_at)]])
                add(profile.body,box("profile-detail",note(key),el("strong",value||"Not provided")));
            add(skills.body,v.skills.length?box("chips",...v.skills.map(s=>el("span",s.skill_name,"rh-badge rh-badge-primary"))):note("No skills assigned yet."));
            const panel=card("Google Calendar");panel.body.className="rh-card-body";
            const action=(label,method)=>{
                const b=el("button",label,"rh-btn rh-btn-secondary rh-btn-sm");
                b.onclick=async()=>{
                    if(method==="disconnect"&&!confirm("Stop syncing? Existing events stay in Google Calendar."))return;
                    b.disabled=true;
                    try{
                        const response=await api.post("/api/calendar/"+method,{});
                        location.assign(response.data?.url||"/volunteer/profile");
                    }catch{b.disabled=false;panel.body.append(note("Could not complete action. Please retry."));}
                };
                return b;
            };
            if(new URLSearchParams(location.search).get("calendar")==="failed")panel.body.append(note("Connection incomplete. Check your Google permissions and try again."));
            if(calendar.connected){
                panel.body.append(el("strong","Roundhouse Shifts"),note(calendar.problem||(!calendar.configured?"Configuration missing.":calendar.checked?"Last checked "+new Date(calendar.checked).toLocaleString("en-GB",{timeZone:zone}):"First sync pending")),
                    box("shift-links",action("Sync now","sync"),action("Disconnect","disconnect")));
            }else if(calendar.configured){
                panel.body.append(note("Automatically add and update shifts in a separate Roundhouse calendar. Previously saved copies stay separate."),action("Connect Google Calendar","connect"));
            }else panel.body.append(note("Automatic sync is unavailable. Use Add to Google Calendar in My Shifts."));
            root.append(box("split",profile.view,box("calendar-stack",skills.view,panel.view)));
        }else if(page==="announcements"){
            header("Announcements","Updates from the Roundhouse team.");
            root.append(feed(false));
        }else if(page==="shifts"){
            header("My Shifts","Your assigned shifts in Beirut local time.");
            const filter=el("select","","rh-select");
            filter.setAttribute("aria-label","Shift status");
            for(const label of ["All shifts","Upcoming","In progress","Past","Cancelled"])filter.add(new Option(label,label));
            const query=search("Event or location");
            const panel=card("Schedule",box("schedule-tools",query,filter));
            query.oninput=filter.onchange=()=>{
                const term=query.value.toLowerCase().trim();
                const ordered=filter.selectedIndex?shifts.filter(s=>status(s)===filter.value):
                [...active,...shifts.filter(s=>!active.includes(s)).reverse()];
                showShifts(panel.body,ordered.filter(({event})=>
                    [event.title,event.location].some(value=>value?.toLowerCase().includes(term))));
            };
            filter.onchange();
            root.append(panel.view);
            reviewPanel();
        }else if(page==="hours"){
            header("My Hours","Assignments through today and recorded hours. Only recorded time counts toward totals.");
            stats(["Total hours",sum(hours)],["This month",sum(hours.filter(r=>r.hours_date.startsWith(today.slice(0,7))))],["Days volunteered",new Set(hours.map(r=>r.hours_date)).size]);
            const field=search("Activity or date"),panel=card("Participation history",field);
            field.oninput=()=>{
                panel.body.replaceChildren();
                for(const r of participationHistory(shifts,hours,today)){
                    const title=r.shift?.event?.title||"Manual entry";
                    if(!(title+" "+r.hours_date+" "+format(r.hours_date)).toLowerCase().includes(field.value.trim().toLowerCase()))continue;
                    add(panel.body,box("line",el("strong",title),el("strong",r.recorded?Number(r.hours)+" h":r.label)),note(format(r.hours_date)+(r.shift?" · "+time(r.shift):"")));
                }
                if(!panel.body.childElementCount)add(panel.body,note(field.value.trim()?"No matching records.":"No participation recorded yet."));
            };
            field.oninput();
            root.append(panel.view);
        }else{
            header("Welcome, "+v.first_name,"Your schedule, contributions and latest team updates.");
            const heading=root.firstElementChild;
            heading.classList.add("dashboard-heading");
            heading.append(box("dashboard-date",window.rhIcon("calendar"),
                el("span",now.toLocaleDateString("en-GB",{timeZone:zone,dateStyle:"full"}))));
            stats(["Upcoming shifts",active.filter(s=>status(s)==="Upcoming").length],["Total hours",sum(hours)],["Days volunteered",new Set(hours.map(r=>r.hours_date)).size]);
            root.querySelectorAll(".metric").forEach((metric,i)=>{
                const target=link(metric.querySelector("span:not(.rh-symbol)").textContent,i?"hours":"shifts");
                metric.querySelector("span:not(.rh-symbol)").replaceWith(target);
            });
            const schedule=card("Next shifts",link("View all →","shifts"));
            showShifts(schedule.body,active.slice(0,3));
            root.append(box("split",schedule.view,feed(true)));
        }
    }
    Promise.all([api.get("/api/portal/me"),api.get("/api/calendar").catch(()=>({data:{}}))]).then(([result,c])=>render(result.data,c.data||{})).catch(()=>{
        const retry=el("button","Try again","rh-btn rh-btn-secondary");
        retry.onclick=()=>location.reload();
        root.replaceChildren(note("Unable to load your workspace."),retry);
    });
})();
