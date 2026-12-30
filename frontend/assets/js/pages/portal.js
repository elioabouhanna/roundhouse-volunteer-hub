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
    const sum=rows=>elapsed(Math.round(rows.reduce((total,r)=>total+Math.round(Number(r.hours)*100),0)*0.6));
    const cancellationPath="/api/portal/cancellations";
    let requests=[];
    const destination=new URLSearchParams(location.search);
    function identify(article,type,id){
        if(id)article.id=type+"-"+id;
    }
    function reveal(){
        const types=page==="hours"?["entry"]:page==="shifts"?["assignment","decision"]:[];
        for(const type of types){
            const id=destination.get(type);
            if(!/^[1-9]\d*$/.test(id))continue;
            const record=$(type+"-"+id);
            if(!record){
                const notice=note("This update is no longer available. Your latest records are shown below.");
                root.firstElementChild.after(notice);
                return;
            }
            record.classList.add("in-destination");
            record.tabIndex=-1;
            record.focus({preventScroll:true});
            record.scrollIntoView({block:"center"});
            return;
        }
    }
    const historyBox=box("rh-card cancel-history");
    async function fetchRequests(){
        try{
            requests=(await api.get(cancellationPath)).data;
            historyBox.replaceChildren(box("rh-card-header",el("h2","Cancellation history","rh-card-title")));
            if(!requests.length)add(historyBox,note("No cancellation requests yet."));
            for(const r of requests){
                const state={pending:"Pending · You are still assigned",approved:"Approved · Removed from this shift",
                  rejected:"Declined · Assignment kept",closed:"Closed · Schedule or attendance changed"}[r.status];
                const [label,meaning]=state.split(" · ");
                add(historyBox,box("line",el("strong",r.title),badge(label,r.status)),note(format(r.event_date)+" · "+time(r)+" · "+meaning),note("Your reason · "+r.reason));
                identify(historyBox.lastChild,"decision",r.assignment_id);
            }
        }catch{historyBox.replaceChildren(note("Cancellation history unavailable. Refresh to try again."));}
    }
    function badge(text,state){
        return el("span",text,"rh-badge v-"+state);
    }
    function button(text,primary=false){
        const b=el("button",text,"rh-btn rh-btn-sm "+(primary?"rh-btn-primary":"rh-btn-secondary"));
        b.type="button";return b;
    }
    function cancellationControl(s){
        const previous=requests.find(x=>x.assignment_id===s.assignment_id);
        if(previous)return box("v-outcome",badge({pending:"Cancellation pending",rejected:"Cancellation declined",closed:"Request closed",approved:"Approved"}[previous.status],previous.status),
            note(previous.status==="pending"?"You remain assigned until staff approve.":"Contact staff if you cannot attend."));
        const trigger=button("Request cancellation"),details=el("dialog","","pass-sheet v-request"),form=el("form"),input=el("textarea","","rh-input");
        const dismiss=button("Keep shift");
        details.setAttribute("aria-label","Request cancellation");
        trigger.onclick=()=>{document.body.append(details);details.showModal();input.focus();};
        details.onclose=()=>details.remove();
        dismiss.onclick=()=>details.close();
        const counter=el("small","0 / 500");
        input.oninput=()=>counter.textContent=input.value.length+" / 500";
        input.required=true;input.maxLength=500;input.rows=3;
        input.placeholder="Briefly explain why you cannot attend.";
        const label=el("label","Reason for staff");label.append(input);
        const submit=el("button","Send request","rh-btn rh-btn-secondary rh-btn-sm"),info=note("");
        info.setAttribute("role","status");submit.type="submit";
        form.append(el("h2","Request cancellation","rh-card-title"),el("strong",s.event.title),note(format(s.event.event_date)+" · "+time(s)),note("You remain assigned until staff approve. You can request once per assignment. Avoid sensitive details."),label,counter,info,box("line",dismiss,submit));
        form.onsubmit=async event=>{
            event.preventDefault();
            if(!input.value.trim()){info.textContent="Enter a reason.";return;}
            submit.disabled=dismiss.disabled=true;details.oncancel=e=>e.preventDefault();
            try{
                await api.post(cancellationPath+"/"+s.assignment_id,{reason:input.value.trim()});
                details.close();
                trigger.replaceWith(badge("Cancellation pending · You are still assigned.","pending"));
                await fetchRequests();
            }catch(err){info.textContent=err.message;submit.disabled=dismiss.disabled=false;details.oncancel=null;}
        };
        details.append(form);return trigger;
    }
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
    async function reviewPanel(container){
        const panel=card("Event reviews");
        panel.view.classList.add("review-panel");
        container.append(panel.view);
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
                    const section=el("details"),summary=el("summary"),editor=el("form");
                    summary.append(box("review-event",el("strong",entry.title),el("small",format(entry.event_date))));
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
                        star.onmouseenter=()=>paint(i);
                        star.onmouseleave=()=>paint(Number(rating.querySelector(":checked")?.value));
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
                    const counter=el("small","","review-limit");
                    feedback.oninput=()=>{counter.textContent=feedback.value.length+" / 1000";};
                    feedback.oninput();editor.append(counter);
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
    function elapsed(minutes){
        const h=Math.floor(minutes/60),m=minutes%60;
        return [h?h+" h":"",m?m+" min":""].filter(Boolean).join(" ")||"0 min";
    }
    // Both lists use inclusive Beirut dates and resolve links before slicing pages.
    function records(panel,items,posts){
        const size=posts?6:10;
        const query=search(posts?"Search title, message or author":"Search activity or date");
        const filter=el("select","","rh-select");
        filter.setAttribute("aria-label",posts?"Announcements":"Activity type");
        for(const option of posts?["All updates","Pinned only"]:["All activities","Shift","Manual entry"])
            filter.add(new Option(option,option));
        const order=el("select","","rh-select");
        order.setAttribute("aria-label","Date order");
        for(const option of ["Newest first","Oldest first"])order.add(new Option(option,option));
        function dateField(name){
            const input=el("input","","rh-input");input.type="date";input.setAttribute("aria-label",name);
            return input;
        }
        const from=dateField("From"),to=dateField("To"),clear=button("Clear");
        const labeled=(name,input)=>{const label=el("label",name);label.append(input);return label;};
        const controls=box("vp-tools",query,filter,labeled("From",from),labeled("To",to),clear);
        const body=box("vp-items"),back=button("Previous"),next=button("Next"),summary=note("");
        summary.setAttribute("role","status");
        const footer=box("vp-pages",summary,box("v-switch",back,next));
        panel.view.firstChild.append(order);
        panel.body.replaceChildren(controls,body,footer);
        panel.view.classList.add("vp-records");
        let index=0;
        const rows=items.map(r=>{
            const title=posts?r.title:r.shift?.event?.title||(r.shift_id?"Assigned shift":"Manual entry");
            const author=posts?r.creator?.name||"Staff":"";
            const stamp=posts?new Date(r.created_at):null;
            const date=posts?stamp.toLocaleDateString("sv-SE",{timeZone:zone}):r.hours_date;
            return {r,title,author,date,stamp,id:posts?"post-"+r.announcement_id:r.hours_id?"entry-"+r.hours_id:"",
                text:[title,date,format(date),author,posts?r.message:r.label,!posts&&!r.shift&&!r.shift_id?"Hours outside a shift":""].join(" ").toLowerCase()};
        });
        function renderPost({r,title,author,stamp,date},open){
            const heading=el("strong",title);
            if(r.pinned)heading.prepend(badge("Pinned","approved")," ");
            const meta=note(author+" · "+format(date)+" · "+stamp.toLocaleTimeString("en-GB",{timeZone:zone,hour:"2-digit",minute:"2-digit"}));
            const copy=el("p",r.message,"copy");
            add(body,box("line",heading,readControl(r,false)),meta,copy);
            body.lastChild.classList.add("pr-post");
            body.lastChild.prepend(window.rhIcon("announcements"));
            if(r.pinned)body.lastChild.classList.add("vp-pin");
            if(r.message.length>220||r.message.split("\n").length>4){
                const toggle=button("");
                function expand(on){
                    toggle.setAttribute("aria-expanded",String(on));
                    toggle.textContent=on?"Show less":"Read more";
                    copy.textContent=on?r.message:r.message.slice(0,220).split("\n").slice(0,4).join("\n").trimEnd()+"…";
                }
                expand(open);
                toggle.onclick=()=>expand(toggle.getAttribute("aria-expanded")!=="true");
                body.lastChild.append(toggle);
            }
        }
        function renderHours({r,title,date}){
            const kind=r.shift||r.shift_id?"Shift":"Manual entry";
            const value=r.recorded?elapsed(Math.round(Number(r.hours)*60)):r.label;
            const detail=note(format(date)+(r.shift?" · "+time(r.shift):""));
            add(body,box("line",box("vp-name",el("strong",kind==="Shift"?title:"Hours outside a shift"),badge(kind,kind==="Shift"?"approved":"closed")),
                el("strong",value,r.recorded?"vp-time":"note")),detail);
        }
        function draw(target=""){
            const term=query.value.trim().toLowerCase();
            const invalid=from.value&&to.value&&from.value>to.value;
            const matches=rows.filter(({r,date,text})=>text.includes(term)&&date>=from.value&&(!to.value||date<=to.value)&&
                (!filter.selectedIndex||(posts?r.pinned:Boolean(r.shift||r.shift_id)===(filter.selectedIndex===1))));
            matches.sort((a,b)=>{
                const pin=posts?Number(!!b.r.pinned)-Number(!!a.r.pinned):0;
                return pin||(order.selectedIndex?-1:1)*(posts?b.stamp-a.stamp:b.date.localeCompare(a.date));
            });
            const hit=target?matches.findIndex(x=>x.id===target):-1;
            if(target)index=hit<0?0:Math.floor(hit/size);
            body.replaceChildren();
            if(posts&&target&&hit<0)add(body,note("This announcement is no longer available."));
            if(!matches.length)add(body,note(invalid?"Choose an end date on or after the start date.":rows.length?
                "No matches. Try another search or clear the filters.":posts?"No announcements yet.":"No participation yet. Recorded hours and assigned shifts through today will appear here."));
            const start=index*size;
            for(const row of matches.slice(start,start+size)){
                if(posts)renderPost(row,row.id===target);
                else renderHours(row);
                if(row.id)body.lastChild.id=row.id;
            }
            footer.hidden=!matches.length;
            back.disabled=index===0;next.disabled=start+size>=matches.length;
            footer.lastChild.hidden=matches.length<=size;
            summary.textContent=(start+1)+"–"+Math.min(start+size,matches.length)+" of "+matches.length;
            if(posts&&hit>=0){
                const article=$(target);
                article.tabIndex=-1;article.focus({preventScroll:true});article.scrollIntoView({block:"center"});
            }
        }
        function reset(){query.value=from.value=to.value="";filter.selectedIndex=order.selectedIndex=index=0;}
        for(const control of [query,from,to,filter,order])control.oninput=()=>{index=0;draw();};
        clear.onclick=()=>{reset();draw();query.focus();};
        for(const [btn,delta] of [[back,-1],[next,1]])btn.onclick=()=>{
            index+=delta;draw();body.tabIndex=-1;body.focus({preventScroll:true});panel.view.scrollIntoView({block:"start"});
        };
        if(posts){
            const jump=()=>{reset();draw(/^#post-\d+$/.test(location.hash)?location.hash.slice(1):"");};
            window.addEventListener("hashchange",jump);jump();
        }else draw(destination.has("entry")?"entry-"+destination.get("entry"):"");
    }
    function updateDots(){
        for(const marker of root.querySelectorAll("[data-post-url]")){
            marker.hidden=!window.RoundhouseReads?.unread(marker.dataset.postUrl);
        }
    }
    document.addEventListener("roundhouse:reads",updateDots);
    function readControl(post,compact){
        const marker=compact?el("span","","pr-dot"):button("Mark as read");
        marker.dataset.postUrl="/volunteer/announcements#post-"+post.announcement_id;
        marker.hidden=!window.RoundhouseReads?.unread(marker.dataset.postUrl);
        if(compact){marker.title="Unread";return marker;}
        marker.className="pr-read";
        marker.setAttribute("aria-label","Mark as read: "+post.title);
        marker.onclick=async()=>{
            const key=window.RoundhouseReads?.unread(marker.dataset.postUrl);
            if(!key)return;
            marker.disabled=true;
            if(!await window.RoundhouseReads.mark(key))marker.textContent="Retry marking as read";
            marker.disabled=false;
        };
        return marker;
    }
    function feed(compact){
        const panel=card(compact?"Announcements":"Team updates",compact?link("View all →","announcements"):null);
        panel.body.append(note("Loading announcements…"));
        api.get("/api/announcements").then(({data})=>{
            for(const post of data){
                if(/^\[Demo\]/.test(post.title))post.message=post.message.replace(/(scheduled for )(\d{4}-\d{2}-\d{2})\b/g,
                    (all,prefix,d)=>{const day=new Date(d+"T12:00Z");return Number.isFinite(+day)&&day.toISOString().startsWith(d)?prefix+format(d):all;});
            }
            if(!compact)return records(panel,data,true);
            panel.body.replaceChildren();
            if(!data.length)add(panel.body,note("No announcements yet."));
            for(const p of data.slice(0,2)){
                const title=link(p.title,"announcements#post-"+p.announcement_id);
                if(p.pinned)title.prepend(el("span","Pinned","rh-badge rh-badge-primary")," ");
                const published=new Date(p.created_at).toLocaleTimeString("en-GB",{timeZone:zone,hour:"2-digit",minute:"2-digit"});
                title.prepend(readControl(p,true));
                add(panel.body,title,note((p.creator?.name||"Staff")+" · "+format(p.created_at)+" · "+published),
                    el("p",p.message.length>96?p.message.slice(0,96)+"…":p.message,"copy"));
                panel.body.lastChild.id="post-"+p.announcement_id;
            }
        }).catch(()=>panel.body.replaceChildren(note("Unable to load announcements. Refresh to retry.")));
        return panel.view;
    }
    async function availabilityPage(){
        const loading=note("Loading your hours…");
        root.append(loading);
        try{
            const {data}=await api.get("/api/portal/availability");
            const pad=n=>String(n).padStart(2,"0");
            const dates=new Set(data.dates),total=el("strong","","av-total"),count=el("span","","av-count");
            const weekly=card("Weekly hours",total),exceptions=card("Days off",count);
            const form=el("form","","availability-form"),status=note("");
            status.setAttribute("role","status");
            const submit=button("Save changes",true);
            submit.type="submit";
            const fields=box("av-fields"),picker=box("av-picker");
            weekly.body.append(fields);
            fields.append(note("Use 24-hour time. Choose a value or type exact minutes."));
            let owner,baseline="",dirty=false,saving=false;
            function hide(){
                owner?.setAttribute("aria-expanded","false");
                owner=null;picker.remove();
            }
            function timeField(day,label,value,container){
                const group=box("av-time");
                const inputs=["hour","minute"].map((unit,i)=>{
                    const input=el("input"),toggle=button("⌄"),title=day+" "+label+" "+unit;
                    Object.assign(input,{inputMode:"numeric",maxLength:2,placeholder:i?"MM":"HH",autocomplete:"off",value:value.split(":")[i]});
                    input.setAttribute("aria-label",title);
                    input.setAttribute("aria-describedby","av-error-"+day);
                    toggle.setAttribute("aria-label","Choose "+title);
                    toggle.setAttribute("aria-expanded","false");
                    function open(){
                        if(owner===toggle){hide();return;}
                        hide();owner=toggle;toggle.setAttribute("aria-expanded","true");
                        const options=box("av-options");
                        picker.replaceChildren(el("strong",title),options);
                        container.append(picker);
                        for(let n=0;n<(i?60:24);n+=i?5:1){
                            const opt=button(pad(n));
                            opt.setAttribute("aria-pressed",String(input.value===pad(n)));
                            opt.onclick=()=>{input.value=pad(n);hide();update();input.focus();input.select();};
                            options.append(opt);
                        }
                        (options.querySelector('[aria-pressed=true]')||options.firstChild).focus();
                    }
                    toggle.onclick=open;
                    input.onkeydown=e=>{if(e.key==="ArrowDown"){e.preventDefault();open();}};
                    input.onfocus=()=>input.select();
                    input.oninput=()=>{hide();update();};
                    input.onblur=()=>{if(/^\d$/.test(input.value)){input.value=pad(input.value);update();}};
                    if(i)group.append(el("b",":"));
                    group.append(box("av-digit",input,toggle));
                    return input;
                });
                return {group,inputs,read:()=>inputs.map(x=>/^\d$/.test(x.value)?pad(x.value):x.value).join(":"),
                    write:t=>inputs.forEach((x,i)=>x.value=t.split(":")[i])};
            }
            document.addEventListener("pointerdown",e=>{
                if(owner&&!picker.contains(e.target)&&e.target!==owner)hide();
            });
            document.addEventListener("focusin",e=>{
                if(owner&&!picker.contains(e.target)&&e.target!==owner)hide();
            });
            picker.onkeydown=e=>{if(e.key==="Escape"){const trigger=owner;hide();trigger.focus();}};
            const rows=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map((day,index)=>{
                const weekday=index+1,entry=data.weekly.find(w=>w.weekday===weekday);
                const container=box("av-day"),check=el("input"),label=el("label");
                check.type="checkbox";check.checked=!!entry;check.setAttribute("role","switch");
                check.onchange=update;label.append(check,day);
                const from=timeField(day,"start",entry?.start_time||"09:00",container);
                const to=timeField(day,"end",entry?.end_time||"17:00",container);
                const length=el("span","","av-length"),copy=button("Copy"),off=note("Off"),error=el("p","","av-error");
                error.id="av-error-"+day;error.setAttribute("role","alert");
                copy.setAttribute("aria-label","Copy "+day+" hours");
                copy.onclick=()=>copyHours(day,from.read(),to.read());
                const range=box("av-range",from.group,el("span","–"),to.group);
                container.append(box("av-row",label,length,range,copy,off),error);
                fields.append(container);
                return {weekday,day,check,from,to,range,copy,off,length,error};
            });
            function copyHours(day,start,end){
                const dialog=el("dialog","","pass-sheet av-copy"),apply=button("Apply hours",true),cancel=button("Cancel");
                dialog.setAttribute("aria-label","Copy hours from "+day);
                dialog.append(el("h2","Copy "+day+" hours","rh-card-title"),el("strong",start+" – "+end),
                    note("Selected days will be turned on and their hours replaced."));
                const targets=rows.filter(row=>row.day!==day).map(row=>{
                    const label=el("label"),check=el("input");check.type="checkbox";
                    label.append(check,row.day,el("small",row.check.checked?row.from.read()+" – "+row.to.read():"Off"));
                    dialog.append(label);return {row,check};
                });
                apply.disabled=true;
                dialog.onchange=()=>apply.disabled=!targets.some(t=>t.check.checked);
                apply.onclick=()=>{
                    for(const {row,check} of targets)if(check.checked){
                        row.check.checked=true;row.from.write(start);row.to.write(end);
                    }
                    update();dialog.close();
                };
                cancel.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
                dialog.append(box("av-actions",cancel,apply));document.body.append(dialog);dialog.showModal();
            }
            const today=new Date().toLocaleDateString("sv-SE",{timeZone:zone});
            const month=new Date(today.slice(0,7)+"-01T12:00:00Z");
            const prev=button("‹"),next=button("›"),title=el("strong"),grid=box("av-grid"),list=box("av-dates");
            prev.setAttribute("aria-label","Previous month");next.setAttribute("aria-label","Next month");
            for(const [b,step] of [[prev,-1],[next,1]])b.onclick=()=>{month.setUTCMonth(month.getUTCMonth()+step);drawDates();};
            exceptions.body.append(box("off-content",note("Select dates to override your weekly hours. Select again to undo."),
                box("line",prev,title,next),grid,list,note("Changes apply to new assignments. Contact staff about existing shifts you cannot attend.")));
            function drawDates(){
                title.textContent=month.toLocaleDateString("en-GB",{timeZone:"UTC",month:"long",year:"numeric"});
                prev.disabled=month.getUTCFullYear()===1000&&month.getUTCMonth()===0;
                next.disabled=month.getUTCFullYear()===9999&&month.getUTCMonth()===11;
                grid.replaceChildren(...Array.from("MTWTFSS",d=>el("span",d)));
                for(let i=0;i<(month.getUTCDay()+6)%7;i++)grid.append(el("span"));
                const cursor=new Date(month);
                while(cursor.getUTCMonth()===month.getUTCMonth()){
                    const date=cursor.toISOString().slice(0,10),b=button(String(cursor.getUTCDate()));
                    b.id="off-"+date;b.setAttribute("aria-label",format(date));
                    b.setAttribute("aria-pressed",String(dates.has(date)));
                    b.disabled=date<today&&!data.dates.includes(date);
                    if(date===today){b.setAttribute("aria-current","date");b.title="Today";}
                    b.onclick=()=>{
                        if(dates.has(date))dates.delete(date);
                        else if(dates.size>=366){count.textContent="366 selected · Remove a date first";return;}
                        else dates.add(date);
                        drawDates();update();($(b.id).disabled?next:$(b.id)).focus({preventScroll:true});
                    };
                    grid.append(b);cursor.setUTCDate(cursor.getUTCDate()+1);
                }
                count.textContent=dates.size+" selected";
                list.replaceChildren();
                if(!dates.size)list.append(note("No days off selected."));
                for(const date of [...dates].sort()){
                    const remove=button(format(date)+" ×");
                    remove.setAttribute("aria-label","Remove "+format(date));
                    remove.onclick=()=>{dates.delete(date);drawDates();update();(list.querySelector("button")||next).focus();};
                    list.append(remove);
                }
            }
            const valid=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
            const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
            function payload(){
                return {weekly:rows.filter(r=>r.check.checked).map(r=>({weekday:r.weekday,start_time:r.from.read(),end_time:r.to.read()})),dates:[...dates].sort()};
            }
            function update(){
                let sum=0,invalid=false;
                for(const {check,from,to,range,copy,off,length,error} of rows){
                    range.hidden=copy.hidden=!check.checked;off.hidden=check.checked;
                    const a=from.read(),b=to.read(),wrong=check.checked&&(!valid(a)||!valid(b)),order=check.checked&&!wrong&&a>=b;
                    error.textContent=wrong?"Enter a time from 00:00 to 23:59.":order?"End time must be later than start time on the same day.":"";
                    for(const field of [from,to])for(const input of field.inputs)
                        input.setAttribute("aria-invalid",String(check.checked&&(!valid(field.read())||order)));
                    copy.disabled=wrong||order;
                    if(copy.disabled)invalid=true;
                    else if(check.checked)sum+=minutes(b)-minutes(a);
                    length.hidden=!check.checked||copy.disabled;
                    length.textContent=length.hidden?"":elapsed(minutes(b)-minutes(a));
                }
                const current=payload(),n=current.weekly.length;
                total.textContent=invalid?"Check hours":n?[Math.floor(sum/60)?Math.floor(sum/60)+" h":"",sum%60?sum%60+" min":""].filter(Boolean).join(" ")+" / week":"Schedule unknown";
                dirty=JSON.stringify(current)!==baseline;
                status.textContent=invalid?"Fix the highlighted times.":dirty?"Unsaved changes":"No changes";
                if(!n)status.textContent+=" · No days enabled means availability is unknown.";
                saveBar.hidden=!dirty;submit.disabled=saving||invalid||!dirty;
            }
            window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
            const panels=box("split",weekly.view,exceptions.view);
            const saveBar=box("availability-save",status,submit);
            form.append(panels,saveBar);
            baseline=JSON.stringify(payload());drawDates();update();
            form.onsubmit=async ev=>{
                ev.preventDefault();
                if(submit.disabled||saving)return;
                hide();saving=true;panels.inert=true;submit.disabled=true;status.textContent="Saving…";
                const body=payload();
                try{
                    await api.put("/api/portal/availability",body);
                    baseline=JSON.stringify(body);dirty=false;saveBar.hidden=true;data.dates=body.dates;drawDates();
                    status.textContent="Availability saved.";
                    window.RoundhouseNotify.success("Availability saved.");
                }catch(err){status.textContent=err.message;submit.disabled=false;}
                finally{saving=false;panels.inert=false;}
            };
            loading.replaceWith(form);
        }catch(err){loading.textContent=err.message+" Refresh to retry.";}
    }
    function render({profile:v,shifts,hours,contact},calendar){
        const name=v.first_name+" "+v.last_name;
        $("rh-user-name").textContent=name;
        $("rh-user-avatar").textContent=(v.first_name[0]+v.last_name[0]).toUpperCase();
        const now=new Date(),today=now.toLocaleDateString("sv-SE",{timeZone:zone});
        const clock=now.toLocaleTimeString("en-GB",{timeZone:zone,hourCycle:"h23"});
        // Calendar timestamps are generated in Beirut by the same timezone library as attendance.
        function bounds(s){
            const day=s.event.event_date;
            const fallback=t=>Date.parse(day+"T"+t.slice(0,5)+":00Z");
            const dates=new URL(s.calendar||"/",location.origin).searchParams.get("dates");
            if(/^\d{8}T\d{6}Z\/\d{8}T\d{6}Z$/.test(dates))
                return dates.split("/").map(x=>Date.parse(x.replace(/(....)(..)(..)T(..)(..)(..)Z/,"$1-$2-$3T$4:$5:$6Z")));
            return [s.start_time,s.end_time].map(t=>{
                const wall=fallback(t);
                const local=new Date(wall).toLocaleString("sv-SE",{timeZone:zone});
                return 2*wall-Date.parse(local.replace(" ","T")+"Z");
            });
        }
        function prepare(){
            for(const s of shifts)[s.begin,s.finish]=bounds(s);
            shifts.sort((a,b)=>a.begin-b.begin);
        }
        prepare();
        const status=s=>s.event.status==="cancelled"?"Cancelled":s.event.status==="completed"||
            s.finish<=Date.now()?"Past":s.begin<=Date.now()?"In progress":"Upcoming";
        const activeShifts=()=>shifts.filter(s=>["Upcoming","In progress"].includes(status(s)));
        function qrState(s){
            if(s.event.status!=="upcoming"||s.departure_ms)return "";
            if(s.arrival_ms)return Date.now()>=Number(s.arrival_ms)&&Date.now()<=s.finish+7200000?"Check out":"";
            return Date.now()>=s.begin-900000&&Date.now()<s.finish?"Check in":"";
        }
        function duration(n){
            return [Math.floor(n/60)?Math.floor(n/60)+" h":"",n%60?n%60+" min":""].filter(Boolean).join(" ");
        }
        function countdown(s){
            const mins=Math.ceil((s.begin-Date.now())/60000);
            const days=Math.floor(mins/1440),hours=Math.floor(mins%1440/60);
            if(days)return "Starts in "+days+(days===1?" day":" days")+(hours?" "+hours+" h":"");
            return mins>0?"Starts in "+duration(mins):"";
        }
        let redraw=()=>{};
        async function refreshAttendance(){
            try{
                const result=await api.get("/api/portal/me");
                shifts=result.data.shifts;prepare();redraw();
            }catch{root.prepend(note("Refresh to check your latest attendance."));}
        }
        function showPlace(text){
            const place=box("v-meta",note(text));
            const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");
            icon.setAttribute("viewBox","0 0 24 24");icon.setAttribute("aria-hidden","true");
            icon.innerHTML='<path d="M12 22S4 13 4 9a8 8 0 1 1 16 0c0 4-8 13-8 13Z"/><circle cx="12" cy="9" r="3"/>';
            place.prepend(icon);return place;
        }
        function showShifts(body,list){
            body.replaceChildren();
            if(!list.length)add(body,note("No shifts in this view."));
            for(const s of list){
                const e=s.event,state=status(s);
                const color={"Cancelled":"danger","Past":"neutral","In progress":"success","Upcoming":"primary"}[state];
                const date=new Date(e.event_date+"T12:00:00Z");
                const tile=box("date-tile",el("span",date.toLocaleDateString("en-GB",{month:"short",timeZone:zone})),el("strong",e.event_date.slice(-2)));
                const details=box("shift-details",box("line",el("strong",e.title),el("span",state,"rh-badge rh-badge-"+color)),
                    box("v-meta",window.rhIcon("clock"),el("span",format(e.event_date)+" · "+time(s)+" · "+duration(Math.round((s.finish-s.begin)/60000)))),
                    showPlace(e.location?.split(" | GPS: ")[0]||"Location pending"));
                if(page==="volunteer"&&s===list[0]&&state==="Upcoming")details.prepend(el("strong",countdown(s),"v-count"));
                if(s.departure_ms)details.append(note("Checked out"));
                else if(s.arrival_ms&&!qrState(s))details.append(note("Checked in · Contact staff about checkout."));
                else if(state==="Upcoming"&&!qrState(s)){
                    const opens=new Date(s.begin-900000).toLocaleString("en-GB",{timeZone:zone,day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
                    details.append(note("Check-in QR opens "+opens+" (Beirut)"));
                }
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
                    if(calendar.connected){
                        const sync=link(calendar.problem?"Check calendar":"✓ Calendar sync on","profile");
                        sync.className="v-sync";actions.append(sync);
                    }
                    if(actions.childElementCount)details.append(actions);
                }
                if(qrState(s)){
                    const pass=el("button","Show attendance QR","rh-btn rh-btn-secondary rh-btn-sm");
                    pass.type="button";
                    const area=el("dialog","","pass-sheet");
                    area.setAttribute("aria-label","Attendance pass for "+e.title);
                    area.onclose=()=>{area.replaceChildren();area.remove();pass.focus();refreshAttendance();};
                    pass.onclick=async()=>{
                        pass.disabled=true;
                        const close=el("button","Close","rh-btn rh-btn-secondary");
                        close.type="button";close.onclick=()=>area.close();
                        const body=box("pass-body",note("Preparing your pass…"));
                        body.setAttribute("aria-live","polite");
                        area.replaceChildren(el("strong",e.title),note(format(e.event_date)+" · "+time(s)),body,close);
                        document.body.append(area);area.showModal();
                        const deadline=Math.min(Date.now()+300000,s.finish+(s.arrival_ms?7200000:0));
                        try{
                            const {data}=await api.post("/api/portal/pass/"+s.shift_id,{});
                            if(!area.open||!area.contains(body))return;
                            const image=el("img");image.src=data.image;image.alt="Attendance QR";
                            const timer=el("span","","pass-time");
                            body.replaceChildren(el("strong",data.action==="in"?"Check in":"Check out"),image,
                                el("code",data.code),timer,note("Show staff this single-use pass."));
                            body.removeAttribute("aria-live");
                            function tick(){
                                if(!area.open||!area.contains(body))return;
                                const left=Math.ceil((deadline-Date.now())/1000);
                                if(left<=0){body.replaceChildren(note("Pass expired. Close this window and request another pass."));return;}
                                timer.textContent="Expires in "+Math.floor(left/60)+":"+String(left%60).padStart(2,"0");
                                setTimeout(tick,1000);
                            }
                            tick();
                        }catch(error){body.replaceChildren(note(error.message));}
                        finally{pass.disabled=false;}
                    };
                    let links=details.querySelector(".shift-links");
                    if(!links){links=box("shift-links");details.append(links);}
                    pass.className="rh-btn rh-btn-primary rh-btn-sm";
                    pass.textContent=qrState(s)+" QR";
                    links.prepend(pass);
                }
                if(page==="shifts"&&state==="Upcoming"&&!s.arrival_ms&&!s.departure_ms)details.append(cancellationControl(s));
                add(body,box("shift-preview",tile,details));
                identify(body.lastChild,"assignment",s.assignment_id);
                if(e.description&&page==="shifts")details.append(note(e.description));
            }
        }
        if(page==="availability"){
            header("Availability","Set your usual hours and days off in Beirut local time.");
            availabilityPage();
        }else if(page==="profile"){
            header("My Profile","Manage your sign-in and calendar settings.");
            const contactLink=el("a","Contact administrator","rh-btn rh-btn-secondary rh-btn-sm");
            contactLink.href="mailto:"+(contact||"")+"?subject="+encodeURIComponent("Roundhouse volunteer profile update");
            const identity=box("rh-card pr-identity",window.RoundhouseUI.avatar(v),
                box("pr-name",el("h2",name,"rh-card-title"),note("Volunteer · Registered "+format(v.created_at))),contactLink);
            const details=card("Personal details"),skills=card("My skills"),security=card("Sign-in security"),panel=card("Google Calendar");
            for(const [part,icon] of [[details,"volunteers"],[skills,"skills"],[security,"settings"],[panel,"calendar"]]){
                part.view.querySelector("h2").prepend(window.rhIcon(icon));
                part.body.className="pr-body";
            }
            for(const [label,value] of [["Email",v.email],["Phone",v.phone]])
                details.body.append(box("profile-detail",note(label),el("strong",value||"Not provided")));
            details.body.append(note("Staff manage your contact details and skills."+(contact?"":" Enter your administrator’s address in your email app.")));
            skills.body.append(v.skills.length?box("chips",...v.skills.map((s,i)=>el("span",s.skill_name,"rh-badge pr-skill-"+i%4))):
                note("No skills assigned yet. Contact staff to add your skills."));
            const change=button("Change password");
            security.body.append(note("Changing your password signs you out on all devices."),change);
            function modal(title){
                const d=el("dialog","","pass-sheet pr-dialog"),heading=el("h2",title,"rh-card-title");
                d.setAttribute("aria-label",title);d.append(heading);
                d.onclose=()=>d.remove();document.body.append(d);return d;
            }
            change.onclick=()=>{
                const dialog=modal("Change password"),form=el("form"),status=note("");
                status.setAttribute("role","status");
                const inputs=["Current password","New password","Confirm new password"].map((name,i)=>{
                    const input=el("input","","rh-input"),toggle=button("Show"),label=el("label",name);
                    input.type="password";input.required=true;input.id="pr-password-"+i;label.htmlFor=input.id;
                    input.autocomplete=i?"new-password":"current-password";
                    toggle.setAttribute("aria-label","Show "+name.toLowerCase());
                    toggle.onclick=()=>{
                        input.type=input.type==="password"?"text":"password";
                        toggle.textContent=input.type==="password"?"Show":"Hide";
                        toggle.setAttribute("aria-label",toggle.textContent+" "+name.toLowerCase());
                    };
                    form.append(box("pr-field",label,box("pr-input",input,toggle)));return input;
                });
                const cancel=button("Cancel"),save=button("Change password",true);
                save.type="submit";cancel.onclick=()=>dialog.close();
                form.append(note("Use at least 12 characters and up to 72 bytes. You’ll need to sign in again."),status,box("pr-actions",cancel,save));
                form.onsubmit=async ev=>{
                    ev.preventDefault();
                    if(save.disabled)return;
                    const [current,password,confirm]=inputs.map(x=>x.value);
                    if([...password.trim()].length<12||new TextEncoder().encode(password).length>72){
                        status.textContent="Use at least 12 characters and up to 72 bytes.";inputs[1].focus();return;
                    }
                    if(password!==confirm){status.textContent="The new passwords don’t match.";inputs[2].focus();return;}
                    if(password===current){status.textContent="Choose a different password.";inputs[1].focus();return;}
                    form.inert=true;save.disabled=true;dialog.oncancel=e=>e.preventDefault();status.textContent="Changing password…";
                    try{
                        await api.put("/api/portal/password",{current,password,confirm});
                        form.reset();status.textContent="Password changed. Returning to sign-in…";
                        location.replace("/login");
                    }catch(err){
                        form.inert=false;dialog.oncancel=null;save.disabled=false;
                        status.textContent=err.message;inputs[0].value="";inputs[0].focus();
                    }
                };
                dialog.append(form);dialog.showModal();inputs[0].focus();
            };
            const feedback=note("");feedback.setAttribute("role","status");
            const state=el("span","","rh-badge");panel.view.firstChild.append(state);
            let busy=false;
            function calendarView(c,message=""){
                const buttons=box("pr-actions");
                const action=(label,method,primary=false)=>{
                    const b=button(label,primary);
                    b.onclick=()=>{
                        if(method!=="disconnect")return run(method);
                        const d=modal("Disconnect Google Calendar?"),cancel=button("Keep connected"),remove=button("Disconnect",true);
                        cancel.onclick=()=>d.close();remove.onclick=()=>{d.close();run(method);};
                        d.append(note("Roundhouse will stop updating your calendar. Existing events will stay in Google Calendar."),box("pr-actions",cancel,remove));
                        d.showModal();cancel.focus();
                    };
                    buttons.append(b);
                };
                async function run(method){
                    if(busy)return;
                    busy=true;buttons.inert=true;
                    feedback.textContent={connect:"Opening Google…",disconnect:"Disconnecting…",sync:"Syncing shifts…",refresh:"Checking status…"}[method];
                    try{
                        if(method!=="refresh"){
                            const result=await api.post("/api/calendar/"+method,{});
                            if(method==="connect"){
                                const target=new URL(result.data.url);
                                if(target.origin!=="https://accounts.google.com")throw Error();
                                location.assign(target.href);return;
                            }
                        }
                        const {data}=await api.get("/api/calendar");
                        const message=method==="disconnect"&&!data.connected?"Calendar disconnected.":
                            method==="sync"&&data.connected&&data.configured&&data.checked&&!data.problem?"Shifts synced.":"";
                        calendarView(data,message);
                    }catch{feedback.textContent="Could not confirm the calendar status. Refresh and try again.";}
                    finally{busy=false;buttons.inert=false;}
                }
                panel.body.replaceChildren();feedback.textContent=message;
                const ok=c.connected&&c.configured&&!c.problem;
                state.textContent=c.unavailable?"Unavailable":ok?"Connected":c.connected?"Needs attention":"Not connected";
                state.className="rh-badge v-"+(ok?"approved":c.connected?"pending":"closed");
                if(c.unavailable){panel.body.append(note("Unable to check your connection."));action("Retry","refresh");}
                else if(c.connected){
                    panel.body.append(el("strong","Roundhouse Shifts"));
                    if(c.problem||!c.configured)panel.body.append(note(c.problem||"Calendar synchronization is unavailable."));
                    if(c.checked)panel.body.append(note("Last synced "+new Date(c.checked).toLocaleString("en-GB",{timeZone:zone,dateStyle:"medium",timeStyle:"short"})+" (Beirut)"));
                    else if(ok)panel.body.append(note("Waiting for the first sync."));
                    if(c.configured)action("Sync now","sync",true);
                    action("Disconnect","disconnect");
                }else if(c.configured){
                    panel.body.append(note("Keep upcoming shifts in a separate Roundhouse calendar."));
                    action("Connect Google Calendar","connect",true);
                }else panel.body.append(note("Automatic sync is unavailable. Use Add to Google Calendar in My Shifts."));
                panel.body.append(buttons,feedback);
            }
            calendarView(calendar,destination.get("calendar")==="failed"?"Connection incomplete. Check your Google permissions and try again.":"");
            root.append(identity,box("pr-grid",details.view,panel.view,skills.view,security.view));
        }else if(page==="announcements"){
            header("Announcements","Updates from the Roundhouse team.");
            root.append(feed(false));
        }else if(page==="shifts"){
            header("My Shifts","Your assigned shifts in Beirut local time.");
            const filter=el("select","","rh-select");
            filter.setAttribute("aria-label","Shift status");
            for(const label of ["All shifts","Upcoming","In progress","Past","Cancelled"])filter.add(new Option(label,label));
            const query=search("Event or location");
            const list=button("List"),month=button("Calendar");
            const panel=card("Schedule",box("schedule-tools",query,filter,box("v-switch",list,month)));
            const rows=box(""),cal=box("v-month"),reviews=box(""),nav=box("v-nav");
            panel.body.append(cal,rows);
            const panes=[panel.view,historyBox,reviews];
            const tabs=["Schedule","Cancellation history","Event reviews"].map((text,i)=>{
                const b=button(text);
                b.onclick=()=>select(i);nav.append(b);return b;
            });
            function select(i){
                panes.forEach((pane,j)=>{pane.hidden=j!==i;tabs[j].setAttribute("aria-pressed",String(i===j));});
            }
            root.append(nav,...panes);
            reviewPanel(reviews);
            select(destination.has("decision")&&!destination.has("assignment")?1:0);
            let calendarMode=false,selected="",cursor=(activeShifts()[0]||shifts.at(-1))?.event.event_date.slice(0,7)||today.slice(0,7);
            function drawMonth(matches){
                const first=new Date(cursor+"-01T12:00Z");
                const prev=button("‹"),next=button("›"),reset=button("Today");
                for(const [b,n] of [[prev,-1],[next,1]]){
                    b.setAttribute("aria-label",n<0?"Previous month":"Next month");
                    b.onclick=()=>{first.setUTCMonth(first.getUTCMonth()+n);cursor=first.toISOString().slice(0,7);selected="";redraw();cal.querySelector('[aria-label="'+b.getAttribute("aria-label")+'"]').focus();};
                }
                reset.onclick=()=>{selected="";cursor=new Date().toLocaleDateString("sv-SE",{timeZone:zone}).slice(0,7);redraw();};
                const title=first.toLocaleDateString("en-GB",{month:"long",year:"numeric",timeZone:"UTC"});
                const grid=box("v-grid",...Array.from("MTWTFSS",d=>el("span",d)));
                cal.replaceChildren(box("line",prev,el("strong",title),next),grid,reset);
                for(let i=0;i<(first.getUTCDay()+6)%7;i++)grid.append(el("span"));
                const counts=new Map();
                matches.forEach(({event:e})=>counts.set(e.event_date,(counts.get(e.event_date)||0)+1));
                while(first.toISOString().startsWith(cursor)){
                    const day=first.toISOString().slice(0,10),b=button(String(first.getUTCDate())),count=counts.get(day)||0;
                    b.disabled=!count;b.setAttribute("aria-label",format(day)+" · "+count+" shifts");
                    b.setAttribute("aria-pressed",String(day===selected));
                    b.onclick=()=>{selected=selected===day?"":day;redraw();gridFocus(day);};
                    function gridFocus(day){cal.querySelector('[aria-label^="'+format(day)+' ·"]').focus();}
                    grid.append(b);first.setUTCDate(first.getUTCDate()+1);
                }
                cal.append(note(selected?"Select the date again to see the whole month.":"Select a highlighted date to filter shifts."));
            }
            redraw=()=>{
                list.setAttribute("aria-pressed",String(!calendarMode));month.setAttribute("aria-pressed",String(calendarMode));
                cal.hidden=!calendarMode;panel.body.classList.toggle("v-columns",calendarMode);
                const term=query.value.toLowerCase().trim(),active=new Set(activeShifts());
                const matches=[...active,...shifts.filter(s=>!active.has(s)).reverse()].filter(s=>
                    (!filter.selectedIndex||status(s)===filter.value)&&[s.event.title,s.event.location].some(v=>v?.toLowerCase().includes(term)));
                if(calendarMode)drawMonth(matches);
                showShifts(rows,calendarMode?matches.filter(s=>s.event.event_date.startsWith(selected||cursor)).sort((a,b)=>a.begin-b.begin):matches);
            };
            query.oninput=filter.onchange=()=>{selected="";redraw();};
            list.onclick=()=>{calendarMode=false;redraw();};
            month.onclick=()=>{calendarMode=true;redraw();};
            redraw();
        }else if(page==="hours"){
            header("My Hours","Assignments through today and recorded hours. Only recorded time counts toward totals.");
            stats(["Total hours",sum(hours)],["This month",sum(hours.filter(r=>r.hours_date.startsWith(today.slice(0,7))))],["Days volunteered",new Set(hours.map(r=>r.hours_date)).size]);
            const download=el("button","Download PDF","rh-btn rh-btn-primary rh-btn-sm");
            download.type="button";
            const certificate=card("Certificate of volunteer service",download);
            certificate.view.classList.add("service-card");
            const eligible=hours.some(row=>row.hours_date<=today&&Number(row.hours)>0);
            const description="Includes all recorded hours through today, including manual entries.";
            const info=note(eligible?description:"Your certificate will be available once staff record your first hours.");
            info.setAttribute("role","status");
            download.disabled=!eligible;
            certificate.view.replaceChildren(box("vp-cert",el("h2","Certificate of volunteer service","rh-card-title"),info),download);
            root.append(certificate.view);
            download.onclick=async()=>{
                download.disabled=true;
                info.textContent="Preparing your PDF…";
                try{
                    const response=await fetch("/api/portal/certificate.pdf",{cache:"no-store"});
                    if(!response.ok||!response.headers.get("content-type")?.includes("application/pdf")){
                        info.textContent=response.status===409?"No recorded hours yet.":"Unable to download. Refresh the page and try again.";
                        return;
                    }
                    const link=el("a");
                    link.href=URL.createObjectURL(await response.blob());
                    link.download="Roundhouse-Service-"+today+".pdf";
                    document.body.append(link);
                    link.click();
                    link.remove();
                    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
                    info.textContent=description;
                }catch{info.textContent="Download failed. Check your connection and try again.";}
                finally{download.disabled=false;}
            };
            const panel=card("Participation history"),attendance=window.attendanceInsights(true);
            const historyTab=button("Participation history"),attendanceTab=button("Attendance");
            function choose(showAttendance){
                panel.view.hidden=showAttendance;attendance.hidden=!showAttendance;
                historyTab.setAttribute("aria-pressed",String(!showAttendance));
                attendanceTab.setAttribute("aria-pressed",String(showAttendance));
            }
            historyTab.onclick=()=>choose(false);attendanceTab.onclick=()=>choose(true);
            root.append(box("v-nav",historyTab,attendanceTab),panel.view,attendance);
            records(panel,participationHistory(shifts,hours,today),false);
            choose(false);
        }else{
            const hour=Number(clock.slice(0,2));
            header("Good "+(hour<12?"morning":hour<18?"afternoon":"evening")+", "+v.first_name,"");
            root.classList.add("v-home");
            root.querySelector(".rh-page-description").remove();
            const heading=root.firstElementChild;
            heading.classList.add("dashboard-heading");
            heading.firstElementChild.classList.add("home-identity");
            heading.firstElementChild.append(link("My profile →","profile"));
            heading.append(box("dashboard-date",window.rhIcon("calendar"),
                el("span",now.toLocaleDateString("en-GB",{timeZone:zone,dateStyle:"full"}))));
            stats(["Upcoming shifts",activeShifts().filter(s=>status(s)==="Upcoming").length],["Total hours",sum(hours)],["Days volunteered",new Set(hours.map(r=>r.hours_date)).size]);
            root.querySelectorAll(".metric").forEach((metric,i)=>{
                const target=link(metric.querySelector("span:not(.rh-symbol)").textContent,i?"hours":"shifts");
                metric.querySelector("span:not(.rh-symbol)").replaceWith(target);
            });
            const schedule=card("Next shifts",link("View all →","shifts"));
            redraw=()=>{
                const active=activeShifts();
                root.querySelector(".metric strong").textContent=active.filter(s=>status(s)==="Upcoming").length;
                const visible=[...shifts.filter(s=>status(s)==="Past"&&qrState(s)),...active].slice(0,3);
                schedule.view.querySelector("h2").textContent=visible.some(s=>status(s)==="Past")?"Checkout due and upcoming shifts":visible.length===1?"Next shift":"Next shifts";
                showShifts(schedule.body,visible);
                if(!visible.length)schedule.body.replaceChildren(box("v-empty",note("No upcoming shifts."),link("Update availability →","availability")));
            };
            redraw();
            const recent=card("Recent activity",link("My hours →","hours"));
            const entries=hours.filter(r=>r.hours_date<=today&&Number(r.hours)>0)
                .sort((a,b)=>b.hours_date.localeCompare(a.hours_date)||b.hours_id-a.hours_id).slice(0,2);
            if(!entries.length)recent.body.append(box("v-empty",note("No hours recorded yet.")));
            for(const r of entries){
                const row=link("","hours?entry="+r.hours_id);
                row.className="home-entry";
                const title=r.shift?.event?.title||(r.shift_id?"Assigned shift":"Hours outside a shift");
                row.append(box("",el("strong",title),note(format(r.hours_date)+(r.shift_id||r.shift?"":" · Manual entry"))),
                    el("strong",elapsed(Math.round(Number(r.hours)*60))));
                recent.body.append(row);
            }
            root.append(box("split",box("calendar-stack",schedule.view,recent.view),feed(true)));
        }
        if(["shifts","volunteer"].includes(page)){
            const snapshot=()=>shifts.map(s=>status(s)+qrState(s)+(page==="volunteer"?countdown(s):"")).join("|");
            let last=snapshot();
            function update(){
                if(document.hidden||document.querySelector("dialog[open]"))return;
                const current=snapshot();
                if(last!==current){last=current;redraw();}
            }
            setInterval(update,1000);
            document.addEventListener("visibilitychange",update);
        }
    }
    Promise.all([api.get("/api/portal/me"),api.get("/api/calendar").catch(()=>({data:{unavailable:true}})),page==="shifts"?fetchRequests():null]).then(([result,c])=>{render(result.data,c.data||{});reveal();}).catch(()=>{
        const retry=el("button","Try again","rh-btn rh-btn-secondary");
        retry.onclick=()=>location.reload();
        root.replaceChildren(note("Unable to load your workspace."),retry);
    });
})();
