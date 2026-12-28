"use strict";
(()=>{
    const $=id=>document.getElementById(id),api=window.RoundhouseAPI,base="/api/announcements";
    const compact=$("latest-posts"),feed=compact||$("feed");
    let posts=[],current,remove;
    function element(tag,text,cls=""){
        const node=document.createElement(tag);
        node.textContent=text;
        node.className=cls;
        return node;
    }
    function render(){
        const term=compact?"":$("find").value.trim().toLowerCase();
        const matches=posts.filter(p=>[p.title,p.message,p.creator?.name].some(v=>v?.toLowerCase().includes(term)));
        feed.replaceChildren();
        if(!matches.length)feed.append(element("p",term?"No matching announcements.":"No announcements yet.","rh-card-body rh-text-secondary"));
        for(const p of compact?matches.slice(0,3):matches){
            const row=element("article","","rh-card-body");
            const date=new Date(p.created_at).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Beirut"});
            if(!compact)row.append(window.rhIcon("announcements"));
            const title=element(compact?"a":"h2",p.title,"rh-card-title");
            if(compact)title.href="/announcements#post-"+p.announcement_id;
            row.id="post-"+p.announcement_id;
            row.append(title,element("div",(p.creator?.name||"Staff")+" · "+date+(p.updated_at!==p.created_at?" · Edited":""),"rh-text-secondary"));
            if(!compact){
                const actions=element("div","","buttons");
                for(const label of ["Edit","Remove"]){
                    const b=element("button",label,"rh-btn rh-btn-sm "+(label==="Edit"?"rh-btn-secondary":"rh-btn-ghost remove"));
                    b.onclick=()=>open(p,label==="Remove");
                    actions.append(b);
                }
                row.append(element("p",p.message,"body-copy"),actions);
            }
            feed.append(row);
        }
    }
    async function load(){
        try{
            posts=(await api.get(base)).data;
            render();
            if(!compact&&location.hash)$(location.hash.slice(1))?.scrollIntoView({block:"center"});
        }catch(err){feed.textContent=err.message;}
    }
    function open(p,del=false){
        current=p;
        remove=del;
        $("fields").hidden=del;
        $("subject").disabled=$("message").disabled=del;
        $("subject").value=p?.title||"";
        $("message").value=p?.message||"";
        $("heading").textContent=del?"Remove announcement?":p?"Edit announcement":"New announcement";
        $("note").textContent=del?'“'+p.title+'” will be permanently removed for everyone.':"Visible to all signed-in staff and volunteers.";
        $("save").textContent=del?"Remove":p?"Save changes":"Publish";
        $("save").className="rh-btn "+(del?"rh-btn-danger":"rh-btn-primary");
        $("issue").hidden=true;
        $("panel").showModal();
        (del?$("cancel"):$("subject")).focus();
    }
    if(!compact){
        $("find").oninput=render;
        $("compose").onclick=()=>open(null);
        $("close").onclick=$("cancel").onclick=()=>{if(!$("save").disabled)$("panel").close();};
        $("panel").oncancel=e=>{if($("save").disabled)e.preventDefault();};
        $("form").oninput=()=>$("issue").hidden=true;
        $("form").onsubmit=async e=>{
            e.preventDefault();
            if($("save").disabled)return;
            $("save").disabled=true;
            const values={title:$("subject").value,message:$("message").value};
            const path=base+"/"+current?.announcement_id;
            try{
                const result=await (remove?api.delete(path):current?api.put(path,values):api.post(base,values));
                $("panel").close();
                $("find").value="";
                history.replaceState(null,"","/announcements");
                window.RoundhouseNotify.success(result.message);
                await load();
            }catch(err){
                $("issue").textContent=err.message;
                $("issue").hidden=false;
            }finally{$("save").disabled=false;}
        };
    }
    load();
})();
