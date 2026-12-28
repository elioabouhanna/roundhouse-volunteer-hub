"use strict";
(()=>{
    const api=window.RoundhouseAPI, endpoint="/api/staff/me";
    const forms=document.querySelectorAll(".settings form");
    function error(form,message){
        const box=form.querySelector("[role=alert]");
        box.textContent=message;
        box.hidden=!message;
    }
    api.get(endpoint).then(({data})=>{
        document.getElementById("display").value=data.name;
        document.getElementById("email").value=data.email;
        forms.forEach(f=>f.querySelector("button[type=submit]").disabled=false);
    }).catch(err=>error(forms[0],err.message));
    for(const form of forms){
        form.oninput=()=>error(form,"");
        form.onsubmit=async e=>{
            e.preventDefault();
            const security=form.id==="security",button=form.querySelector("button[type=submit]");
            if(button.disabled)return;
            button.disabled=true;
            try{
                const data=Object.fromEntries(new FormData(form));
                if(security&&data.password!==data.confirm)throw Error("New passwords do not match.");
                const result=await api.put(endpoint+(security?"/password":""),data);
                if(security){form.reset();location.replace("/login");return;}
                document.getElementById("display").value=data.name.trim();
                window.RoundhouseNotify.success(result.message);
                window.dispatchEvent(new Event("rh:staff-changed"));
            }catch(err){error(form,err.message);}
            finally{button.disabled=false;}
        };
    }
})();
