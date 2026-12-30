"use strict";
(()=>{
    const $=id=>document.getElementById(id),api=window.RoundhouseAPI,base="/api/announcements";
    const compact=$("latest-posts"),feed=compact||$("feed");
    const zone="Asia/Beirut";
    const day=new Intl.DateTimeFormat("sv-SE",{timeZone:zone});
    const stamp=new Intl.DateTimeFormat("en-GB",{timeZone:zone,dateStyle:"medium",timeStyle:"short"});
    let posts=[],current,remove,page=1,busy=false,request=0;
    function el(tag,text,cls=""){
        const node=document.createElement(tag);
        node.textContent=text;node.className=cls;
        return node;
    }
    function article(p,preview=false){
        const row=el("article","",compact?"dashboard-post":"rh-card-body");
        const title=el(compact?"a":"h2",p.title,"rh-card-title");
        if(p.pinned){
            title.prepend(el("span","Pinned","pin-tag")," ");
            row.classList.add("pinned");
        }
        if(compact)title.href="/announcements#post-"+p.announcement_id;
        if(!preview)row.id="post-"+p.announcement_id;
        row.append(title);
        if(!preview){
            const edited=p.updated_at&&p.updated_at!==p.created_at?" · Edited":"";
            row.append(el("div",(p.creator?.name||"Staff")+" · "+stamp.format(new Date(p.created_at))+edited,"rh-text-secondary"));
        }
        if(compact)return row;
        const body=el("p",p.message,"body-copy");
        row.append(body);
        if(preview)return row;
        const menu=el("button","•••","more");
        menu.setAttribute("aria-label","Manage "+p.title);
        menu.onclick=()=>manage(p);
        row.append(menu);
        if(p.message.length>200||p.message.split("\n").length>3){
            const expand=el("button","","expand");
            let full=location.hash==="#"+row.id;
            function draw(){
                body.classList.toggle("short",!full);
                expand.textContent=full?"Show less":"Read more";
                expand.setAttribute("aria-expanded",String(full));
            }
            expand.onclick=()=>{full=!full;draw();};
            draw();row.append(expand);
        }
        return row;
    }
    function render(target){
        if(compact){
            const latest=[...posts].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)
                || b.announcement_id-a.announcement_id).slice(0,2);
            feed.replaceChildren(...latest.map(p=>article(p)));
            if(!latest.length)feed.append(el("p","No announcements yet.","rh-card-body rh-text-secondary"));
            return;
        }
        const term=$("find").value.trim().toLowerCase(),from=$("from").value,to=$("to").value;
        const dir=$("order").value==="old"?1:-1;
        const list=posts.filter(p=>{
            const d=day.format(new Date(p.created_at));
            return d>=from&&(!to||d<=to)&&[p.title,p.message,p.creator?.name||"Staff"].some(v=>v.toLowerCase().includes(term));
        }).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||dir*(Date.parse(a.created_at)-Date.parse(b.created_at)||a.announcement_id-b.announcement_id));
        const size=+$("limit").value,last=Math.max(1,Math.ceil(list.length/size));
        const index=list.findIndex(p=>"post-"+p.announcement_id===target);
        page=index>=0?1+Math.floor(index/size):Math.min(last,Math.max(1,page));
        const start=(page-1)*size;
        feed.replaceChildren(...list.slice(start,start+size).map(p=>article(p)));
        if(!list.length)feed.append(el("p",to&&from>to?"End date must be on or after the start date.":posts.length?"No matches. Try clearing your filters.":"No announcements yet.","rh-card-body rh-text-secondary"));
        $("pages").hidden=!list.length;
        $("range").textContent=(start+1)+"–"+Math.min(start+size,list.length)+" of "+list.length;
        $("prev").disabled=page===1;$("next").disabled=page===last;
        $("page").textContent=page+" / "+last;
        if(index>=0)$(target).scrollIntoView({block:"center"});
    }
    async function load(target){
        const id=++request;
        try{
            const result=await api.get(base);
            if(id!==request)return;
            posts=result.data;render(target);
        }catch(err){
            if(id!==request)return;
            if(compact){
                const retry=el("button","Retry","rh-btn rh-btn-secondary");
                retry.type="button";
                retry.onclick=()=>{retry.disabled=true;load();};
                feed.replaceChildren(el("p","Announcements unavailable.","rh-card-body"),retry);
            }else feed.textContent=err.message;
            if(!compact)$("pages").hidden=true;
        }
    }
    if(compact){load();return;}
    function manage(p){
        current=p;
        $("which").textContent=p.title;
        $("pin").textContent=p.pinned?"Unpin":"Pin to top";
        $("pinError").hidden=true;
        $("manage").showModal();
    }
    $("exit").onclick=()=>{if(!busy)$("manage").close();};
    $("manage").oncancel=e=>{if(busy)e.preventDefault();};
    $("pin").onclick=async()=>{
        if(busy)return;
        busy=true;
        try{
            const result=await api.put(base+"/"+current.announcement_id+"/pin",{pinned:!current.pinned});
            $("manage").close();
            window.RoundhouseNotify.success(result.message);
            await load("post-"+current.announcement_id);
        }catch(err){$("pinError").textContent=err.message;$("pinError").hidden=false;}
        finally{busy=false;}
    };
    function counts(){
        $("tc").textContent=$("subject").value.length+" / 150";
        $("mc").textContent=$("message").value.length+" / 5000";
    }
    function preview(on){
        $("preview").hidden=!on;$("fields").hidden=on||remove;
        $("inspect").textContent=on?"← Back":"Preview";
        if(on)$("preview").replaceChildren(article({title:$("subject").value.trim(),message:$("message").value.trim(),pinned:current?current.pinned:$("important").checked},true));
        $("panel").scrollTop=0;
    }
    function open(p,del=false){
        if(busy)return;
        $("manage").close();
        current=p;remove=del;
        $("subject").disabled=$("message").disabled=del;
        $("subject").value=p?.title||"";$("message").value=p?.message||"";
        $("important").checked=false;$("pinLabel").hidden=!!p;
        $("inspect").hidden=del;
        $("heading").textContent=del?"Remove announcement?":p?"Edit announcement":"New announcement";
        $("note").textContent=del?'“'+p.title+'” will be permanently removed for everyone.':"Visible to all signed-in staff and volunteers.";
        $("save").textContent=del?"Remove":p?"Save changes":"Publish";
        $("save").className="rh-btn "+(del?"rh-btn-danger":"rh-btn-primary");
        $("issue").hidden=true;
        counts();preview(false);$("panel").showModal();
        (del?$("cancel"):$("subject")).focus();
    }
    $("edit").onclick=()=>open(current);
    $("remove").onclick=()=>open(current,true);
    $("compose").onclick=()=>open(null);
    function first(){page=1;render();}
    function clear(){
        $("find").value=$("from").value=$("to").value="";
        $("order").value="new";first();
    }
    $("clear").onclick=clear;$("find").oninput=first;
    for(const id of ["from","to","order","limit"])$(id).onchange=first;
    for(const id of ["prev","next"])$(id).onclick=()=>{
        page+=id==="next"?1:-1;render();$("find").scrollIntoView({block:"center"});
    };
    function cancel(){
        if(busy)return;
        if(!$("preview").hidden){preview(false);return;}
        $("panel").close();if(current)manage(current);
    }
    $("cancel").onclick=cancel;
    $("panel").oncancel=e=>{e.preventDefault();cancel();};
    $("close").onclick=()=>{if(!busy)$("panel").close();};
    $("form").oninput=()=>{counts();$("issue").hidden=true;};
    function valid(){
        if(remove||($("subject").value.trim()&&$("message").value.trim()))return true;
        $("issue").textContent="Enter a title and message.";$("issue").hidden=false;return false;
    }
    $("inspect").onclick=()=>{if(!busy&&valid())preview($("preview").hidden);};
    $("form").onsubmit=async e=>{
        e.preventDefault();
        if(busy||!valid())return;
        busy=true;$("save").disabled=true;
        const values={title:$("subject").value,message:$("message").value};
        if(!current)values.pinned=$("important").checked;
        const path=base+"/"+current?.announcement_id;
        try{
            const result=await (remove?api.delete(path):current?api.put(path,values):api.post(base,values));
            $("panel").close();
            if(!current)clear();
            history.replaceState(null,"","/announcements");
            window.RoundhouseNotify.success(result.message);
            await load(current&&!remove?"post-"+current.announcement_id:null);
        }catch(err){$("issue").textContent=err.message;$("issue").hidden=false;}
        finally{busy=false;$("save").disabled=false;}
    };
    if(new URLSearchParams(location.search).get("new")==="1"){
        history.replaceState(null,"","/announcements");open(null);
    }
    window.addEventListener("hashchange",()=>{clear();render(location.hash.slice(1));});
    load(location.hash.slice(1));
})();
