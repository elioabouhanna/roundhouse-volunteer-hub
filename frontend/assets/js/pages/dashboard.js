"use strict";

        const getElement =
            id => document.getElementById(id);


        // ============================================
        // GREETING AND DATE
        // ============================================

        function initializeGreeting() {

            const now = new Date();

            const hour = now.getHours();

            let greeting;


            if (hour < 12) {

                greeting = "Good morning";

            } else if (hour < 18) {

                greeting = "Good afternoon";

            } else {

                greeting = "Good evening";

            }


            getElement(
                "dashboard-greeting"
            ).textContent = greeting;


            getElement(
                "dashboard-date"
            ).textContent = now.toLocaleDateString(
                "en-GB",
                {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                }
            );


            getElement(
                "current-year"
            ).textContent = now.getFullYear();

        }


        // ============================================
        // API REQUESTS
        // ============================================

        async function fetchData(url) {

            const response = await fetch(url, {

                method: "GET",

                credentials: "same-origin",

                cache: "no-store",

                headers: {
                    "Accept": "application/json"
                }

            });


            if (
                response.redirected ||
                response.status === 401
            ) {

                window.location.replace("/login");

                throw new Error(
                    "Authentication required."
                );

            }


            if (!response.ok) {

                throw new Error(
                    "Unable to load dashboard information."
                );

            }


            const result = await response.json();


            if (
                !result.success ||
                !Array.isArray(result.data)
            ) {

                throw new Error(
                    "Invalid server response."
                );

            }


            return result.data;

        }


        // ============================================
        // VOLUNTEER STATISTICS
        // ============================================

        function displayVolunteerStatistics(volunteers) {

            const activeVolunteers =
                volunteers.filter(
                    volunteer =>
                        volunteer.status === "active"
                );


            const accounts =
                volunteers.filter(
                    volunteer =>
                        volunteer.has_account === true
                );


            getElement(
                "total-volunteers"
            ).textContent =
                volunteers.length.toLocaleString();


            getElement(
                "active-volunteers"
            ).textContent =
                activeVolunteers.length.toLocaleString();


            getElement(
                "volunteer-accounts"
            ).textContent =
                accounts.length.toLocaleString();

        }


        // ============================================
        // RECENT VOLUNTEERS
        // ============================================

        function displayRecentVolunteers(volunteers) {

            const list =
                getElement("recent-volunteers");


            list.replaceChildren();


            getElement("volunteer-empty").hidden =
                volunteers.length !== 0;


            if (volunteers.length === 0) {
                return;
            }


            // Use most recently allocated volunteer IDs
            // until a dedicated dashboard API is available.

            const recentVolunteers = [...volunteers]

                .sort(
                    (a, b) =>
                        b.volunteer_id - a.volunteer_id
                )

                .slice(0, 5);


            for (const volunteer of recentVolunteers) {

                const row =
                    document.createElement("li");

                row.className = "dashboard-volunteer";


                const person =
                    document.createElement("div");

                person.className = "rh-person";


                const avatar =
                    document.createElement("span");

                avatar.className = "rh-avatar";

                avatar.setAttribute(
                    "aria-hidden",
                    "true"
                );


                const firstName =
                    volunteer.first_name || "";

                const lastName =
                    volunteer.last_name || "";


                avatar.textContent = (
                    firstName.charAt(0) +
                    lastName.charAt(0)
                ).toUpperCase();


                const information =
                    document.createElement("div");

                information.className = "rh-person-info";


                const name =
                    document.createElement("div");

                name.className =
                    "dashboard-volunteer-name";

                name.textContent =
                    `${firstName} ${lastName}`.trim();


                const email =
                    document.createElement("div");

                email.className =
                    "dashboard-volunteer-email";

                email.textContent =
                    volunteer.email || "No email";


                information.append(name, email);

                person.append(avatar, information);


                const badge =
                    document.createElement("span");


                const isActive =
                    volunteer.status === "active";


                badge.className = isActive
                    ? "rh-badge rh-badge-success"
                    : "rh-badge rh-badge-neutral";


                const dot =
                    document.createElement("span");

                dot.className = "rh-badge-dot";


                badge.append(

                    dot,

                    document.createTextNode(
                        isActive ? "Active" : "Inactive"
                    )

                );


                row.append(person, badge);

                list.appendChild(row);

            }

        }


        // ============================================
        // DASHBOARD DATA
        // ============================================

        async function loadDashboard() {

            const errorBox =
                getElement("dashboard-error");

            const retryButton =
                getElement("retry-dashboard");


            errorBox.hidden = true;

            retryButton.disabled = true;


            getElement(
                "volunteer-list-loading"
            ).hidden = false;


            getElement(
                "volunteer-load-error"
            ).hidden = true;


            getElement(
                "volunteer-empty"
            ).hidden = true;


            getElement(
                "recent-volunteers"
            ).replaceChildren();


            const results = await Promise.allSettled([

                fetchData("/api/volunteers"),

                fetchData("/api/skills")

            ]);


            const volunteersResult = results[0];

            const skillsResult = results[1];


            if (volunteersResult.status === "fulfilled") {

                displayVolunteerStatistics(
                    volunteersResult.value
                );

                displayRecentVolunteers(
                    volunteersResult.value
                );

            } else {

                errorBox.hidden = false;

                getElement(
                    "volunteer-load-error"
                ).hidden = false;

                getElement(
                    "total-volunteers"
                ).textContent = "—";

                getElement(
                    "active-volunteers"
                ).textContent = "—";

                getElement(
                    "volunteer-accounts"
                ).textContent = "—";

            }


            if (skillsResult.status === "fulfilled") {

                getElement(
                    "total-skills"
                ).textContent =
                    skillsResult.value.length.toLocaleString();

            } else {

                errorBox.hidden = false;

                getElement(
                    "total-skills"
                ).textContent = "—";

            }


            getElement(
                "volunteer-list-loading"
            ).hidden = true;


            retryButton.disabled = false;

        }


        // ============================================
        // INITIALIZATION
        // ============================================

        getElement("retry-dashboard")
            .addEventListener(
                "click",
                loadDashboard
            );


        initializeGreeting();

        loadDashboard();

window.RoundhouseAPI.get("/api/hours").then(({data,today})=>{
    const month=data.filter(r=>r.hours_date.startsWith(today.slice(0,7)));
    document.getElementById("month-hours").textContent=month.reduce((n,r)=>n+Math.round(r.hours*100),0)/100+" h this month";
}).catch(()=>{});

;(()=>{
 const item=(tag,text="",cls="")=>{
  const node=document.createElement(tag);node.textContent=text;node.className=cls;return node;
 };
 const section=item("section","","rh-card rh-card-body feedback-overview");
 section.append(item("h2","Event reviews","rh-card-title"));
 document.querySelector("main").append(section);
 window.RoundhouseAPI.get("/api/review-summary").then(({data})=>{
  if(!data.total){section.append(item("p","Ratings and feedback will appear here after the first review."));return;}
  section.append(item("p",data.average+" / 5  ·  "+data.total+(data.total===1?" review":" reviews")+" across all events"));
  const grid=item("div","","feedback-grid");
  function chart(title,entries){
   const group=item("div");group.append(item("strong",title));
   for(const [label,count] of entries){
    const row=item("div","","feedback-bar"),bar=item("progress","",label);
    bar.max=data.total;bar.value=count;bar.setAttribute("aria-label",label);
    row.append(item("span",label),bar,item("strong",String(count)));group.append(row);
   }
   grid.append(group);
  }
  chart("Star ratings",data.ratings.map((count,i)=>[(i+1)+" ★",count]).reverse());
  chart("Estimated sentiment",Object.entries(data.tones));
  section.append(grid,item("small","English comments only for tone estimates. Open a completed event to read its reviews."));
 }).catch(()=>section.append(item("p","Review summary unavailable.")));
})();
