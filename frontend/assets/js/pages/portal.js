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
    function render({profile:v,shifts,hours}){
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
                    el("span",format(e.event_date)+" · "+time(s)),note(e.location||"Location pending"));
                add(body,box("shift-preview",tile,details));
                if(e.description&&page==="shifts")details.append(note(e.description));
            }
        }
        if(page==="profile"){
            header("My Profile","Contact a staff member to correct your details or update your skills.");
            const profile=card("Personal details"),skills=card("My skills");
            profile.body.append(box("profile-head",window.RoundhouseUI.avatar(v),box("",el("strong",name),note("Volunteer"))));
            for(const [key,value] of [["Email",v.email],["Phone",v.phone],["Registered",format(v.created_at)]])
                add(profile.body,box("profile-detail",note(key),el("strong",value||"Not provided")));
            add(skills.body,v.skills.length?box("chips",...v.skills.map(s=>el("span",s.skill_name,"rh-badge rh-badge-primary"))):note("No skills assigned yet."));
            root.append(box("split",profile.view,skills.view));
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
    api.get("/api/portal/me").then(result=>render(result.data)).catch(()=>{
        const retry=el("button","Try again","rh-btn rh-btn-secondary");
        retry.onclick=()=>location.reload();
        root.replaceChildren(note("Unable to load your workspace."),retry);
    });
})();
