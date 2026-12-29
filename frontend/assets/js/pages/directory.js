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
        for (const label of ["Volunteer","Skills","Status","Account",""]) {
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
            row.append(identity(v, true), tags, badge(v),
                node("span","account rh-text-secondary",v.has_account ? "Created" : "No account"),more);
            results.append(row);
        }
    }

    function renderSkills(rows) {
        const grid = node("div","catalog");
        for (const s of rows) {
            const link = node("a");
            link.href = "/volunteers?skill_id=" + encodeURIComponent(s.skill_id);
            link.append(window.rhIcon("skills"),node("span","",s.skill_name),node("b","","→"));
            grid.append(link);
        }
        results.append(grid);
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
                const skills = (await api.get(catalog)).data.filter(s =>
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
    $("close").onclick = close;
    panel.oncancel = e => { if (saving) e.preventDefault(); };
    panel.onclose = () => {
        if (!panel.open) {
            revision++;
            editor.replaceChildren();
            editor.onsubmit = null;
        }
    };

    function open(title) {
        revision++;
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
        actions.append(button("Cancel",close),submit);
        editor.append(error,actions);
        editor.onsubmit = async event => {
            event.preventDefault();
            if (saving) return;
            const values = new FormData(editor);
            saving = true;
            error.hidden = true;
            $("close").disabled = true;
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
                $("close").disabled = false;
                submit.textContent = label;
            }
        };
        editor.querySelector("input")?.focus();
    }

    function profile(v, simple = false) {
        open(simple ? "Manage volunteer" : "Volunteer profile");
        editor.append(identity(v),badge(v));
        if (!simple) {
            const history = node("a","rh-btn rh-btn-secondary","Participation history");
            history.href="/hours?volunteer_id="+v.volunteer_id;
            const timeline=node("details","participation");
            const summary=node("summary","","Loading participation history…");
            timeline.append(summary);
            const windows=node("details"),caption=node("summary","","Weekly availability");
            windows.append(caption);
            editor.append(windows,history,timeline);
            api.get("/api/availability/"+v.volunteer_id).then(({data})=>{
                const days=["","Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
                windows.append(node("p","",data.weekly.map(w=>days[w.weekday]+" "+w.start_time+"–"+w.end_time).join(" · ")||"No weekly hours shared."));
                if(data.dates.length)windows.append(node("p","","Unavailable on "+data.dates.join(", ")));
            }).catch(()=>caption.textContent="Availability unavailable. Reopen to retry.");
            api.get("/api/hours/history/"+v.volunteer_id).then(({data,today})=>{
                const rows=participationHistory(data.shifts,data.hours,today);
                const total=data.hours.reduce((n,r)=>n+Math.round(r.hours*100),0)/100;
                history.textContent="View recorded hours · "+total+" h";
                summary.textContent="Participation history ("+rows.length+")";
                timeline.open=true;
                if(!rows.length) timeline.append(node("p","","No entries through today."));
                for(const r of rows){
                    const date=new Date(r.hours_date+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
                    const time=r.shift?" · "+r.shift.start_time.slice(0,5)+"–"+r.shift.end_time.slice(0,5):"";
                    const line=node("div");
                    line.append(node("strong","",r.shift?.event?.title||"Manual entry"),
                        node("p","",date+time+" · "+(r.recorded?Number(r.hours)+" h":r.label)));
                    timeline.append(line);
                }
            }).catch(()=>{summary.textContent="History unavailable. Reopen the profile to retry.";});
            const joined = new Date(v.created_at);
            editor.append(node("p","","Phone · " + v.phone),
                node("p","","Login account · " + (v.has_account ? "Created" : "No account")),
                node("p","","Registered · " + (Number.isNaN(+joined) ? "—" : joined.toLocaleDateString("en-GB"))),
                node("strong","","Skills"),node("p","",v.skills.map(s=>s.skill_name).join(", ") || "None assigned"));
        }
        const actions = node("div","profile-actions");
        actions.append(button("Edit profile",()=>edit(v)),button("Manage skills",()=>assign(v)));
        if (v.has_account || v.status === "active") {
            actions.append(button(v.has_account ? "Reset password" : "Create account",()=>account(v)));
        }
        actions.append(button(v.status === "active" ? "Deactivate" : "Activate",()=>status(v),"rh-btn rh-btn-secondary " + (v.status==="active" ? "deactivate" : "")));
        if (simple) actions.prepend(button("View profile",()=>profile(v)));
        editor.append(actions);
    }

    function edit(v) {
        open(v ? "Edit volunteer" : "Add volunteer");
        field("First name","first_name","text",100,v?.first_name);
        field("Last name","last_name","text",100,v?.last_name);
        field("Email","email","email",150,v?.email);
        field("Phone","phone","tel",30,v?.phone);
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
            editor.replaceChildren(identity(v),count,choices);
            const link = node("a","","Open skills catalogue");
            link.href = "/skills";
            editor.append(link);
            if (!all.data.length) { count.textContent = "Create a skill first."; return; }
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
        open("Add skill");
        field("Skill name","skill_name","text",100);
        saveAction("Add skill", values=>api.post(catalog,{skill_name:values.get("skill_name")}));
    };
    if (volunteers) initSkills();
    else load();
})();
