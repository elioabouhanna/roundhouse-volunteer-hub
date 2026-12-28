"use strict";
(()=>{
    function addPasswordEye(input){
        const label=input.closest("label");
        const name=label.textContent.trim().toLowerCase().replace(/^confirm .*password$/, "password confirmation");
        const field=document.createElement("div");
        field.className="rh-secret";
        input.id ||= "secret-"+input.name;
        label.htmlFor=input.id;
        label.replaceWith(field);
        field.append(label);
        const wrap=document.createElement("div");
        wrap.className="rh-secret-control";
        const button=document.createElement("button");
        button.type="button";
        button.setAttribute("aria-controls",input.id);
        button.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M3 3L21 21"/></svg>';
        function show(visible){
            input.type=visible?"text":"password";
            button.title=(visible?"Hide ":"Show ")+name;
            button.setAttribute("aria-label",button.title);
        }
        button.onclick=()=>show(input.type==="password");
        wrap.append(input,button);
        field.append(wrap);
        show(false);
    }
    window.addPasswordEye=addPasswordEye;
    document.querySelectorAll("#security input[type=password]").forEach(addPasswordEye);
    function hide(){
        document.querySelectorAll(".rh-secret-control input[type=text]").forEach(input=>input.nextElementSibling.click());
    }
    document.addEventListener("submit",hide,true);
    window.addEventListener("pagehide",hide);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)hide();});
})();
