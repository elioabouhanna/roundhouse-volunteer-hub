"use strict";
window.RoundhouseUI=(()=>{
    function item(tag,cls,text){
        const x=document.createElement(tag);
        x.className=cls;
        x.textContent=text;
        return x;
    }
    function avatar(v){
        const icon=item("span","rh-avatar",(v.first_name[0]+v.last_name[0]).toUpperCase());
        icon.setAttribute("aria-hidden","true");
        return icon;
    }
    function picker(host,people,choose,conflict=()=>false,selected=null,locked=false){
        const search=item("input","rh-input","");
        search.type="search";
        search.placeholder="Search name, email or skill";
        search.setAttribute("aria-label","Find volunteer");
        const list=item("div","people-list","");
        const message=item("small","","");
        message.setAttribute("role","status");
        host.replaceChildren(search,list,message);
        function draw(){
            list.replaceChildren();
            let count=0;
            for(const v of people){
                const skills=(v.skills||[]).map(s=>s.skill_name).join(", ");
                const full=v.first_name+" "+v.last_name;
                if(selected?selected!=v.volunteer_id:!(full+" "+v.email+" "+skills).toLowerCase().includes(search.value.trim().toLowerCase()))continue;
                count++;
                const row=item("button","person-choice","");
                row.type="button";
                const body=item("span","",full);
                body.append(item("small","",v.email));
                if(skills&&!selected)body.append(item("small","",skills));
                const blocked=conflict(v);
                row.append(avatar(v),body,item("span","choice-state",blocked?"Time conflict":selected?locked?"Selected":"Change":"Select"));
                row.disabled=blocked||locked;
                row.onclick=()=>{
                    if(blocked||locked)return;
                    selected=selected?null:v.volunteer_id;
                    search.value="";
                    choose(selected);
                    draw();
                    (selected?list.firstChild:search).focus();
                };
                list.append(row);
            }
            search.hidden=!!selected;
            message.textContent=count?"":"No volunteers found.";
        }
        draw();
    }
    return {picker,avatar,item};
})();
