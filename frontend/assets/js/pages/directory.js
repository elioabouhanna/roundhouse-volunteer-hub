"use strict";
(() => {
    const api = window.RoundhouseAPI;
    const notify = window.RoundhouseNotify;
    const $ = id => document.getElementById(id);
    const volunteers = document.body.dataset.page === "volunteers";
    const base = "/api/volunteers";
    const catalog = "/api/skills";
    const results = $("results"), panel = $("panel"), editor = $("editor");
    let page = 1, request = 0, timer, saving = false, revision = 0;
    let selectedSkill = new URLSearchParams(location.search).get("skill_id") || "";
    if (!/^[1-9]\d*$/.test(selectedSkill)) selectedSkill = "";

    function node(tag, style, text) {
        const el = document.createElement(tag);
        if (style) el.className = style;
        if (text != null) el.textContent = text;
        return el;
    }

    function button(text, action, style = "rh-btn rh-btn-secondary") {
        const el = node("button", style, text);
        el.type = "button";
        el.onclick = action;
        return el;
    }

    const fullName = v => v.first_name + " " + v.last_name;
    const badge = v => node("span", "rh-badge rh-badge-" +
        (v.status === "active" ? "success" : "neutral"),
        v.status === "active" ? "Active" : "Inactive");

    function identity(v, link = false) {
        const el = node(link ? "button" : "div", "identity rh-person");
        if (link) {
            el.type = "button";
            el.onclick = () => profile(v);
            el.title = "View " + fullName(v);
        }
        const text = node("span");
        text.append(node("strong", "", fullName(v)), node("small", "", v.email));
        el.append(node("span", "rh-avatar", v.first_name[0] + v.last_name[0]), text);
        return el;
    }

    function renderVolunteers(rows) {
        const head = node("div", "entry heading");
        for (const label of ["Volunteer","Phone","Skills","Status","Account",""]) {
            head.append(node("span", "", label));
        }
        results.append(head);
        for (const v of rows) {
            const row = node("article", "entry");
            const tags = node("div", "tags");
            for (const skill of v.skills.slice(0, 2)) {
                tags.append(node("span", "rh-badge rh-badge-primary", skill.skill_name));
            }
            if (!v.skills.length) tags.append(node("small","rh-text-secondary","No skills"));
            if (v.skills.length > 2) tags.append(node("small","","+" + (v.skills.length - 2)));
            tags.title = v.skills.map(s => s.skill_name).join(", ");
            const more = button("•••", () => profile(v, true), "rh-btn-icon more");
            more.setAttribute("aria-label", "Actions for " + fullName(v));
            row.append(identity(v, true), node("span","phone",v.phone || "—"), tags, badge(v),
                node("span","account rh-badge "+(v.has_account?"linked":"unlinked"),v.has_account ? "Created" : "No account"),more);
            results.append(row);
        }
    }

    // Original 24px line icons. Custom skill names use a tag.
    function skillIcon(name) {
        const shapes={
            "childcare":"M6 8a8 8 0 0 1 12 0a3 3 0 0 1 2 6 8 8 0 0 1-16 0 3 3 0 0 1 2-6M10 4q5 6 4 0M9 12h.1m5.9 0h.1M10 16q2 2 4 0",
            "communication":"M4 4h16v12H10l-6 4zM8 9h8M8 12h5",
            "data entry":"M3 4h18v16H3zM3 9h18M3 14h18M9 9v11",
            "event management":"M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15l3 3 5-5",
            "first aid":"M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
            "food safety":"M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM8 11l3 3 5-5",
            "fundraising":"M12 2v20M17 6H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H6",
            "gardening":"M12 21v-8Q12 4 22 4q0 10-10 10M12 17Q2 17 2 7q10 0 10 10",
            "graphic design":"M4 20l3-11 10-6 4 4-6 10zM4 20l6-6M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 5l4 4",
            "logistics":"M2 17V5h13v12H8m7-9h4l3 5v4h-2M4 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0m12 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
            "mentoring":"M3 19V5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1M12 6v14",
            "photography":"M3 7h4l2-3h6l2 3h4v13H3zM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0",
            "public speaking":"M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M12 17v5M8 22h8",
            "recycling":"M7 9l5-7 5 8m0-5v5h-5M5 12l-3 6h8m-4-4 4 4-4 4M20 13l2 5h-8m4-4-4 4 4 4",
            "registration":"M8 5H4v16h16V5h-4M8 3h8v4H8zM8 13l3 3 5-5",
            "social media":"M3 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M15 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M15 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0M9 11l6-4M9 13l6 4",
            "sports":"M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 3v18M3 12h18M6 6q6 6 0 12M18 6q-6 6 0 12",
            "teamwork":"M5 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0M2 20q0-6 6-6t6 6M15 5a3 3 0 0 1 0 6M17 14q5 0 5 6",
            "translation":"M2 5h12M8 2v3M4 8q2 5 7 7M12 5Q11 13 3 17M12 21l5-12 5 12M14 17h6",
            "tutoring":"M2 9l10-5 10 5-10 5zM6 12v5q6 4 12 0v-5M22 9v8"
        };
        const key=name.toLowerCase();
        const image=icon("star");
        image.firstChild.setAttribute("d",Object.hasOwn(shapes,key)?shapes[key]:"M3 3h9l10 10-9 9L3 12zM8 8h.01");
        const tone=["mint","blue","violet","gold","rose"][Math.max(0,Object.keys(shapes).indexOf(key))%5];
        const box=node("span","skill-symbol "+tone);
        box.append(image);
        return box;
    }

    const usage=(n,label)=>Number(n)+" "+label+(Number(n)===1?"":"s");
    function renderSkills(rows) {
        const grid=node("div","catalog");
        for(const s of rows){
            const card=node("article","skill-card");
            const link=node("a");
            link.href="/volunteers?skill_id="+encodeURIComponent(s.skill_id)+"&from=skills&q="+encodeURIComponent($("search").value);
            const title=node("span","skill-title");
            title.append(node("strong","",s.skill_name),node("small","",usage(s.volunteer_count,"volunteer")));
            link.append(skillIcon(s.skill_name),title);
            const more=button("•••",()=>manageSkill(s),"rh-btn-icon more");
            more.setAttribute("aria-label","Manage "+s.skill_name);
            more.title="Rename or delete";
            card.append(link,more);
            grid.append(card);
        }
        results.append(grid);
    }

    function skillForm(s) {
        open(s?"Rename skill":"Add skill");
        const input=field("Skill name","skill_name","text",100,s?.skill_name);
        input.placeholder="e.g. Community outreach";
        if(s) editor.append(node("p","","The new name will appear on all linked volunteer profiles and shifts."));
        saveAction(s?"Save changes":"Add skill",async values=>{
            const skill_name=values.get("skill_name").trim().replace(/\s+/g," ");
            if(!skill_name) throw Error("Enter a skill name.");
            if(s && skill_name===s.skill_name) throw Error("Enter a different name.");
            const result=s?await api.patch(catalog+"/"+s.skill_id,{skill_name,original_name:s.skill_name}):await api.post(catalog,{skill_name});
            if ($("search").value.trim()) $("search").value=skill_name;
            page=1;
            return result;
        });
    }

    function manageSkill(s){
        open("Manage skill");
        const heading=node("div","skill-heading");
        heading.append(skillIcon(s.skill_name),node("strong","",s.skill_name));
        const used=Number(s.volunteer_count)!==0 || Number(s.shift_count)!==0;
        const rename=button("Rename skill",()=>enterScreen(()=>skillForm(s)));
        const remove=button("Delete skill",()=>enterScreen(()=>{
            open("Delete skill?");
            editor.append(node("p","","Delete “"+s.skill_name+"” from the catalogue? This cannot be undone."));
            saveAction("Delete skill",async()=>{
                const result=await api.delete(catalog+"/"+s.skill_id,{original_name:s.skill_name});
                $("search").value="";
                return result;
            },true);
        }),"rh-btn rh-btn-secondary skill-remove");
        remove.disabled=used;
        const row=node("div","skill-options");
        row.append(rename,remove);
        editor.append(heading,node("p","",usage(s.volunteer_count,"volunteer")+" · "+usage(s.shift_count,"shift")),row);
        if(used) editor.append(node("p","skill-help","Remove this skill from linked volunteers and shifts before deleting it."));
    }
    async function load() {
        clearTimeout(timer);
        const ticket = ++request;
        const limit = Number($("limit").value);
        const search = $("search").value.trim();
        results.setAttribute("aria-busy","true");
        results.inert = true;
        $("summary").textContent = "Loading…";
        $("previous").disabled = $("next").disabled = true;
        $("number").textContent = "";
        try {
            let rows, total, pages, current;
            if (volunteers) {
                const response = await api.get(base + "/directory", {
                    page, limit, search, status: $("status").value, account: $("account").value,
                    sort: $("sort").value, skill_id: $("skill_id").value
                });
                rows = response.data;
                ({total_records:total, total_pages:pages, current_page:current} = response.pagination);
            } else {
                const list = (await api.get(catalog)).data;
                if(ticket!==request) return;
                $("skill-total").textContent=usage(list.length,"skill");
                $("clear").hidden=!search;
                $("summary").closest("footer").hidden=list.length<=25;
                history.replaceState(null,"",location.pathname+(search?"?q="+encodeURIComponent(search):""));
                const skills = list.filter(s =>
                    s.skill_name.toLowerCase().includes(search.toLowerCase()));
                total = skills.length;
                pages = Math.ceil(total / limit);
                current = Math.min(page, pages || 1);
                rows = skills.slice((current-1)*limit, current*limit);
            }
            if (ticket !== request) return;
            page = current;
            results.replaceChildren();
            if (rows.length) {
                if (volunteers) renderVolunteers(rows);
                else renderSkills(rows);
            } else {
                const empty = node("div","rh-empty-state");
                empty.append(node("h2","rh-empty-title","No matching " + document.body.dataset.page),
                    node("span","rh-text-secondary","Clear the filters or add a new record."));
                results.append(empty);
            }
            $("summary").textContent = total ? ((page-1)*limit+1) + "–" +
                ((page-1)*limit+rows.length) + " of " + total : "0 results";
            $("number").textContent = page + " / " + (pages || 1);
            $("previous").disabled = page <= 1;
            $("next").disabled = page >= pages;
        } catch (error) {
            if (ticket !== request) return;
            const box = node("div","rh-empty-state");
            box.append(node("p","",error.message),button("Retry",load));
            results.replaceChildren(box);
            $("summary").textContent = "Unable to load records";
        } finally {
            if (ticket === request) {
                results.removeAttribute("aria-busy");
                results.inert = false;
            }
        }
    }

    async function initSkills() {
        const select = $("skill_id");
        select.disabled = true;
        try {
            const {data} = await api.get(catalog);
            for (const s of data) select.add(new Option(s.skill_name,String(s.skill_id)));
            select.value = selectedSkill;
            if (selectedSkill && !select.value) notify.warning("That skill is no longer available.");
            if (!select.value) select.value = "";
            select.disabled = false;
        } catch {
            notify.warning("Skills could not load. Refresh to retry.");
        }
        load();
    }

    function reset() {
        $("filters").reset();
        selectedSkill = "";
        if (volunteers) history.replaceState(null,"",location.pathname);
        page = 1;
        load();
    }
    $("clear").onclick = reset;
    $("previous").onclick = () => { page--; load(); };
    $("next").onclick = () => { page++; load(); };
    $("filters").onsubmit = event => { event.preventDefault(); page = 1; load(); };
    $("search").oninput = () => {
        request++;
        clearTimeout(timer);
        page = 1;
        $("previous").disabled = $("next").disabled = true;
        timer = setTimeout(load,250);
    };
    document.querySelectorAll(".directory select").forEach(select => {
        select.onchange = () => {
            if (select.id === "skill_id") history.replaceState(null,"",location.pathname +
                (select.value ? "?skill_id=" + select.value : ""));
            page = 1;
            load();
        };
    });

    // Native dialog keeps focus inside the current task.
    function close() { if (!saving) panel.close(); }
    // Only profile and management screens become parents. Never retain password forms.
    const parents = [];
    const back = button("← Back", previousScreen, "v-back");
    back.hidden = true;
    $("panel-title").before(back);
    function enterScreen(show) {
        if (saving) return;
        parents.push({title:$("panel-title").textContent, nodes:[...editor.childNodes],
            focus:document.activeElement, scroll:panel.scrollTop});
        show();
    }
    function previousScreen() {
        if (saving) return;
        const parent = parents.pop();
        if (!parent) return close();
        open(parent.title);
        editor.append(...parent.nodes);
        parent.focus?.focus({preventScroll:true});
        panel.scrollTop = parent.scroll;
    }
    $("close").onclick = close;
    panel.oncancel = e => { if (saving || parents.length) {
        e.preventDefault();
        previousScreen();
    } };
    panel.onclose = () => {
        if (!panel.open) {
            parents.length = 0;
            revision++;
            editor.replaceChildren();
            editor.onsubmit = null;
        }
    };

    function open(title) {
        revision++;
        if (!panel.open) parents.length = 0;
        back.hidden = !parents.length;
        back.title = parents.length ? "Back to " + parents.at(-1).title : "";
        editor.oninput = null;
        $("panel-title").textContent = title;
        editor.replaceChildren();
        editor.onsubmit = e => e.preventDefault();
        if (!panel.open) panel.showModal();
        panel.scrollTop = 0;
        $("close").focus();
        return revision;
    }

    function field(label,name,type,max,value = "") {
        const wrapper = node("label","",label);
        const input = node("input","rh-input");
        Object.assign(input,{type,name,required:true,maxLength:max,value});
        if (type === "password") input.autocomplete = "new-password";
        wrapper.append(input);
        editor.append(wrapper);
        if (type === "password") window.addPasswordEye(input);
        return input;
    }

    function saveAction(label, operation, danger = false) {
        const error = node("div","rh-alert rh-alert-danger");
        error.setAttribute("role","alert");
        error.hidden = true;
        editor.oninput = () => { error.hidden = true; };
        const actions = node("div","buttons");
        const submit = node("button", "rh-btn " + (danger ? "rh-btn-danger" : "rh-btn-primary"),label);
        submit.type = "submit";
        actions.append(button("Cancel",previousScreen),submit);
        editor.append(error,actions);
        editor.onsubmit = async event => {
            event.preventDefault();
            if (saving) return;
            const values = new FormData(editor);
            saving = true;
            error.hidden = true;
            back.disabled = $("close").disabled = true;
            submit.textContent = "Saving…";
            const controls = [...editor.elements].filter(item => !item.disabled);
            controls.forEach(el => el.disabled = true);
            try {
                const result = await operation(values);
                panel.close();
                notify.success(result.message || "Saved successfully.");
                load();
            } catch (err) {
                error.textContent = err.message;
                error.hidden = false;
                error.scrollIntoView({block:"nearest"});
            } finally {
                saving = false;
                controls.forEach(el => el.disabled = false);
                back.disabled = $("close").disabled = false;
                submit.textContent = label;
            }
        };
        editor.querySelector("input")?.focus();
    }

    function icon(key) {
        const paths = {
            person:"M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2",
            email:"M3 5h18v14H3zM3 6l9 7 9-7",
            phone:"M5 3h4l2 5-3 2q2 4 6 6l2-3 5 2v4q0 3-5 2A20 20 0 0 1 3 8Q2 3 5 3Z",
            edit:"M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4",
            star:"M12 3l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
            lock:"M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
            power:"M12 2v10M6 5a9 9 0 1 0 12 0"
        };
        const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
        svg.setAttribute("viewBox","0 0 24 24");
        svg.setAttribute("aria-hidden","true");
        svg.setAttribute("class","v-icon");
        const path=document.createElementNS(svg.namespaceURI,"path");
        path.setAttribute("d",paths[key]);
        svg.append(path);
        return svg;
    }

    function personHeader(v) {
        const box=node("div","v-person");
        box.append(identity(v),badge(v));
        return box;
    }

    function profile(v, simple = false) {
        open(simple ? "Manage volunteer" : "Volunteer profile");
        editor.append(personHeader(v));
        if (!simple) profileTabs(v);
        const actions=node("div","profile-actions");
        function action(key,label,fn) {
            const item=button(label,()=>enterScreen(()=>fn(v)));
            item.prepend(icon(key));
            actions.append(item);
        }
        if(simple) action("person","View profile",profile);
        action("edit","Edit profile",edit);
        action("star","Manage skills",assign);
        if(v.has_account || v.status==="active") action("lock",v.has_account?"Reset password":"Create account",account);
        if(actions.childElementCount%2) actions.lastChild.classList.add("wide");
        editor.append(actions);
        const active=v.status==="active";
        const toggle=button(active?"Deactivate volunteer":"Activate volunteer",()=>enterScreen(()=>status(v)),"v-state"+(active?" deactivate":""));
        toggle.prepend(icon("power"));
        editor.append(toggle);
    }

    function profileTabs(v) {
        const bar=node("div","v-tabs");
        bar.setAttribute("role","tablist");
        bar.setAttribute("aria-label","Volunteer details");
        const panels=["Overview","Availability","Participation"].map((name,i)=>{
            const tab=button(name,()=>select(i),"v-tab");
            const pane=node("section","v-pane");
            tab.id="v-tab-"+i;
            pane.id="v-pane-"+i;
            tab.setAttribute("role","tab");
            tab.setAttribute("aria-controls",pane.id);
            pane.setAttribute("role","tabpanel");
            pane.setAttribute("aria-labelledby",tab.id);
            pane.tabIndex=0;
            bar.append(tab);
            return pane;
        });
        editor.append(bar,...panels);
        const [overview,availability,history]=panels;
        const date=value=>new Date(value).toLocaleDateString("en-GB",{timeZone:"Asia/Beirut",day:"numeric",month:"short",year:"numeric"});
        const info=node("dl","v-info");
        for(const [key,value] of [["Phone",v.phone||"—"],["Login account",v.has_account?"Created":"No account"],["Registered",isNaN(Date.parse(v.created_at))?"—":date(v.created_at)]]){
            info.append(node("dt","",key),node("dd","",value));
        }
        const tags=node("div","tags");
        for(const skill of v.skills) tags.append(node("span","rh-badge rh-badge-primary",skill.skill_name));
        if(!v.skills.length) tags.append(node("p","","No skills assigned"));
        overview.append(info,node("strong","","Skills"),tags);
        async function loadPane(i){
            const pane=panels[i];
            pane.replaceChildren(node("p","","Loading…"));
            try {
                if(i===1){
                    const {data}=await api.get("/api/availability/"+v.volunteer_id);
                    const days=["","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
                    pane.replaceChildren(node("strong","","Weekly availability"));
                    for(const w of data.weekly) pane.append(node("p","",days[w.weekday]+" · "+w.start_time.slice(0,5)+"–"+w.end_time.slice(0,5)));
                    if(!data.weekly.length) pane.append(node("p","","No weekly hours shared."));
                    pane.append(node("strong","","Days off"),node("p","",data.dates.map(date).join(", ")||"None listed"));
                }else{
                    const {data,today}=await api.get("/api/hours/history/"+v.volunteer_id);
                    const rows=participationHistory(data.shifts,data.hours,today);
                    const total=data.hours.reduce((n,r)=>n+Math.round(r.hours*100),0)/100;
                    const link=node("a","v-hours","View recorded hours · "+total+" h →");
                    link.href="/hours?volunteer_id="+v.volunteer_id;
                    pane.replaceChildren(link);
                    if(!rows.length) pane.append(node("p","","No entries through today."));
                    for(const r of rows){
                        const time=r.shift?" · "+r.shift.start_time.slice(0,5)+"–"+r.shift.end_time.slice(0,5):"";
                        const line=node("div","v-line");
                        line.append(node("strong","",r.shift?.event?.title||"Manual entry"),
                          node("p","",date(r.hours_date)+time+" · "+(r.recorded?Number(r.hours)+" h":r.label)));
                        pane.append(line);
                    }
                }
            }catch{
                pane.replaceChildren(node("p","","Could not load these details."),button("Retry",()=>loadPane(i)));
            }
        }
        function select(index){
            panels.forEach((pane,i)=>{
                pane.hidden=i!==index;
                bar.children[i].tabIndex=pane.hidden?-1:0;
                bar.children[i].setAttribute("aria-selected",String(!pane.hidden));
            });
            if(!panels[index].childElementCount) loadPane(index);
        }
        bar.onkeydown=e=>{
            const index=Array.from(bar.children).indexOf(e.target);
            const next={ArrowRight:(index+1)%3,ArrowLeft:(index+2)%3,Home:0,End:2}[e.key];
            if(typeof next!=="number") return;
            e.preventDefault();
            select(next);
            bar.children[next].focus();
        };
        select(0);
    }

    function edit(v) {
        open(v ? "Edit volunteer" : "Add volunteer");
        const names=node("div","v-names");
        editor.append(names);
        function contact(label,key,type,max,hint,symbol){
            const input=field(label,key,type,max,v?.[key]);
            input.placeholder=hint;
            const container=input.parentElement;
            const wrap=node("span","v-input");
            container.append(node("span","v-required"," *"),wrap);
            wrap.append(icon(symbol),input);
            if(type==="text") names.append(container);
        }
        contact("First name","first_name","text",100,"Maya","person");
        contact("Last name","last_name","text",100,"Khoury","person");
        contact("Email","email","email",150,"maya@example.com","email");
        contact("Phone","phone","tel",30,"+961 71 123 456","phone");
        if (v?.has_account) editor.append(node("p","","Changing the email also changes the sign-in address."));
        if (!v) editor.append(node("p","","After saving, open the profile to assign skills or create a login."));
        saveAction(v ? "Save changes" : "Add volunteer", values => {
            const data = Object.fromEntries(values);
            return v ? api.put(base + "/" + v.volunteer_id,data) : api.post(base,data);
        });
    }

    function status(v) {
        const active = v.status === "active";
        const label = active ? "Deactivate" : "Activate";
        open(label + " volunteer?");
        editor.append(identity(v),node("p","", active ?
            "This blocks volunteer access. Existing participation records are kept." :
            "This restores active status. An existing login can be used again."));
        saveAction(label,()=>api.patch(base + "/" + v.volunteer_id + "/status",
            {status:active ? "inactive" : "active"}),active);
    }

    function account(v) {
        const label = v.has_account ? "Reset password" : "Create account";
        open(label);
        editor.append(identity(v),node("p","","Use at least 12 characters and at most 72 UTF-8 bytes."));
        field(v.has_account ? "New password" : "Initial password","password","password",72);
        field("Confirm password","confirmation","password",72);
        if (v.has_account) editor.append(node("p","","A reset ends existing volunteer sessions."));
        if (v.status !== "active") editor.append(node("p","","Login stays disabled until activation."));
        saveAction(label,values=>{
            const password = values.get("password");
            if (password !== values.get("confirmation")) throw Error("Passwords do not match.");
            if (!password.trim() || password.length < 12 || new TextEncoder().encode(password).length > 72)
                throw Error("Use at least 12 characters and at most 72 UTF-8 bytes.");
            const url = base + "/" + v.volunteer_id + "/account";
            return v.has_account ? api.patch(url + "/password",{password}) : api.post(url,{password});
        });
    }

    async function assign(v) {
        const id = open("Manage skills");
        const url = base + "/" + v.volunteer_id + "/skills";
        editor.append(node("p","","Loading skills…"));
        try {
            const [all,current] = await Promise.all([api.get(catalog),api.get(url)]);
            if (!panel.open || id !== revision) return;
            const selected = new Set(current.data.map(s=>s.skill_id));
            const count = node("p");
            const choices = node("div","choices");
            const update = () => count.textContent = choices.querySelectorAll(":checked").length + " selected";
            const search=node("input","rh-input");
            search.type="search";
            search.placeholder="Search skills";
            search.setAttribute("aria-label","Search skills");
            search.onkeydown=e=>{if(e.key==="Enter") e.preventDefault();};
            const empty=node("p","","No matching skills.");
            empty.hidden=true;
            count.setAttribute("role","status");
            const tools=node("div","v-tools");
            tools.append(search,count);
            editor.replaceChildren(personHeader(v),tools,choices,empty);
            search.oninput=()=>{
                const term=search.value.trim().toLowerCase();
                for(const label of choices.children) label.hidden=!label.textContent.toLowerCase().includes(term);
                choices.scrollTop=0;
                empty.hidden=!!choices.querySelector("label:not([hidden])");
                choices.hidden=!empty.hidden;
            };
            const link = node("a","","Open skills catalogue");
            link.href = "/skills";
            editor.append(link);
            if (!all.data.length) { tools.replaceChildren(node("p","","Create a skill first.")); choices.hidden=true; return; }
            for (const s of all.data) {
                const label = node("label");
                const input = node("input");
                Object.assign(input,{type:"checkbox",name:"skill",value:s.skill_id,checked:selected.has(s.skill_id)});
                label.append(input,s.skill_name);
                choices.append(label);
            }
            choices.onchange = update;
            update();
            saveAction("Save skills", data=>api.put(url,{skill_ids:data.getAll("skill").map(Number)}));
        } catch (error) {
            if (panel.open && id === revision) editor.replaceChildren(node("p","",error.message),button("Retry",()=>assign(v)));
        }
    }

    $("add").onclick = () => {
        if (volunteers) return edit();
        skillForm();
    };
    if (volunteers) {
        const params=new URLSearchParams(location.search);
        if(params.get("from")==="skills"){
            const returnLink=node("a","back-skills","← Back to Skills");
            const q=params.get("q");
            returnLink.href="/skills"+(q?"?q="+encodeURIComponent(q):"");
            document.querySelector(".rh-page-title").before(returnLink);
        }
        if(params.get("status")==="active")$("status").value="active";
        initSkills();
        if(params.get("new")==="1"){
            history.replaceState(null,"","/volunteers");
            $("add").click();
        }
    }
    else {
        $("search").value=(new URLSearchParams(location.search).get("q")||"").slice(0,250);
        load();
    }
})();
