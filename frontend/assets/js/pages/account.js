"use strict";
(()=>{
    const $=id=>document.getElementById(id),api=window.RoundhouseAPI,endpoint="/api/staff/me";
    const profile=$("profile"),security=$("security"),modal=$("passwordPanel");
    const save=profile.querySelector("[type=submit]"),next=security.querySelector("[type=submit]");
    let original=null,saving=false,busy=false;
    function error(form,message=""){
        const box=form.querySelector("[role=alert]");
        box.textContent=message;box.hidden=!message;
    }
    function update(name){
        original=name;
        $("display").value=$("nameplate").textContent=name;
        const parts=name.trim().split(/\s+/);
        $("initials").textContent=(parts.length>1?parts[0][0]+parts.at(-1)[0]:name.slice(0,2)).toUpperCase();
        save.disabled=true;
    }
    api.get(endpoint).then(({data})=>{
        update(data.name);
        $("address").textContent=$("email").value=data.email;
        $("change").disabled=false;
    }).catch(err=>error(profile,err.message));
    function changed(){
        const value=$("display").value.trim();
        save.disabled=saving||original===null||!value||value===original;
    }
    profile.oninput=()=>{error(profile);changed();};
    profile.onsubmit=async e=>{
        e.preventDefault();
        if(save.disabled)return;
        const name=$("display").value.trim();
        saving=save.disabled=$("display").readOnly=true;
        try{
            const result=await api.put(endpoint,{name});
            update(name);window.RoundhouseNotify.success(result.message);
            window.dispatchEvent(new Event("rh:staff-changed"));
        }catch(err){error(profile,err.message);}
        finally{saving=$("display").readOnly=false;changed();}
    };
    const {current,password,confirm}=security.elements;
    function validate(){
        const value=password.value,bytes=new TextEncoder().encode(value).length;
        const checks={length:value.trim().length>=12,bytes:bytes<=72,match:!!value&&value===confirm.value};
        $("bytes").textContent=bytes+" / 72 bytes";
        for(const [id,ok] of Object.entries(checks)){
            const touched=id==="match"?confirm.value:value;
            $(id).className=!touched?"":ok?"pass":"fail";
        }
        next.disabled=!current.value||!Object.values(checks).every(Boolean);
        return !next.disabled;
    }
    function stage(review){
        security.hidden=review;$("confirmPanel").hidden=!review;
        $("pwTitle").textContent=review?"Confirm password change":"Change password";
        if(modal.open)(review?$("back"):current).focus();
    }
    $("change").onclick=()=>{error(security);stage(false);validate();modal.showModal();current.focus();};
    security.oninput=()=>{error(security);validate();};
    security.onsubmit=e=>{e.preventDefault();if(validate())stage(true);};
    $("back").onclick=()=>{if(!busy)stage(false);};
    $("dismiss").onclick=$("cancel").onclick=()=>{if(!busy)modal.close();};
    modal.oncancel=e=>{
        if(busy||security.hidden){e.preventDefault();if(!busy)stage(false);}
    };
    modal.onclose=()=>{
        security.reset();
        security.querySelectorAll('input[type=text]').forEach(i=>i.nextElementSibling.click());
    };
    $("commit").onclick=async()=>{
        if(busy||!security.hidden||!validate())return;
        busy=$("commit").disabled=true;
        try{
            await api.put(endpoint+"/password",Object.fromEntries(new FormData(security)));
            security.reset();location.replace("/login");
        }catch(err){stage(false);error(security,err.message);}
        finally{busy=$("commit").disabled=false;}
    };
})();
