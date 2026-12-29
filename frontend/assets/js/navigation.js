"use strict";

(function () {

    // ==================================================
    // ROUNDHOUSE VOLUNTEER HUB
    // Shared Staff Navigation
    // ==================================================

    const STORAGE_KEY = "roundhouse-sidebar-collapsed";

    const mobileQuery = window.matchMedia(
        "(max-width: 991px)"
    );


    // ==================================================
    // SVG ICONS
    // ==================================================

    const icons = {

        logo: `
            <circle cx="9" cy="7" r="3"></circle>
            <path d="M3 21v-2a6 6 0 0 1 12 0v2"></path>
            <path d="M16 4a3 3 0 0 1 0 6"></path>
            <path d="M21 21v-2a6 6 0 0 0-4-5.65"></path>
        `,

        dashboard: `
            <rect x="3" y="3" width="7" height="7" rx="2"></rect>
            <rect x="14" y="3" width="7" height="7" rx="2"></rect>
            <rect x="3" y="14" width="7" height="7" rx="2"></rect>
            <rect x="14" y="14" width="7" height="7" rx="2"></rect>
        `,

        volunteers: `
            <circle cx="9" cy="7" r="4"></circle>
            <path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2"></path>
            <path d="M17 3a4 4 0 0 1 0 8"></path>
            <path d="M22 21v-2a6 6 0 0 0-4-5.65"></path>
        `,

        skills: `
            <path d="M12 2l3 6 7 1-5 5 1.2 7-6.2-3.3L5.8 21 7 14 2 9l7-1z"></path>
        `,

        calendar: `
            <rect x="3" y="5" width="18" height="16" rx="3"></rect>
            <path d="M16 3v4"></path>
            <path d="M8 3v4"></path>
            <path d="M3 11h18"></path>
            <path d="M8 15h2"></path>
            <path d="M14 15h2"></path>
        `,

        clock: `
            <circle cx="12" cy="12" r="9"></circle>
            <path d="M12 7v5l3 2"></path>
        `,

        announcements: `
            <path d="M3 9v6a1 1 0 0 0 1 1h3l11 4V4L7 8H4a1 1 0 0 0-1 1z"></path>
            <path d="M7 8v8"></path>
            <path d="M7 16l1 5h4l-1-4"></path>
            <path d="M21 9v6"></path>
        `,

        settings: `
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M12 3v2M12 19v2M3 12h2M19 12h2"></path>
            <path d="M5.6 5.6L7 7M17 17l1.4 1.4"></path>
            <path d="M5.6 18.4L7 17M17 7l1.4-1.4"></path>
            <circle cx="12" cy="12" r="7"></circle>
        `,

        logout: `
            <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5"></path>
            <path d="M16 8l4 4-4 4"></path>
            <path d="M9 12h11"></path>
        `,

        menu: `
            <path d="M4 6h16"></path>
            <path d="M4 12h16"></path>
            <path d="M4 18h16"></path>
        `,

        chevron: `
            <path d="M9 6l6 6-6 6"></path>
        `

    };


    // ==================================================
    // ICON GENERATOR
    // ==================================================

    // Render only the built-in line icons.
    window.rhIcon=function(name){
        const holder=document.createElement("span");
        holder.className="rh-symbol symbol-"+name;
        holder.innerHTML=getIcon(name);
        return holder;
    };
    document.querySelectorAll("[data-symbol]").forEach(node=>node.prepend(window.rhIcon(node.dataset.symbol)));
    function getIcon(name) {

        if (!Object.hasOwn(icons, name)) {
            return "";
        }

        return `
            <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
                focusable="false"
            >
                ${icons[name]}
            </svg>
        `;

    }


    // ==================================================
    // NAVIGATION CONFIGURATION
    // ==================================================

    const portal=document.body.dataset.workspace==="volunteer";
    const navigationSections = portal ? [
        {title:"Workspace",items:[
            {label:"Dashboard",path:"/volunteer",icon:"dashboard",enabled:true},
            {label:"My Shifts",path:"/volunteer/shifts",icon:"calendar",enabled:true},
            {label:"Availability",path:"/volunteer/availability",icon:"clock",enabled:true},
            {label:"My Hours",path:"/volunteer/hours",icon:"clock",enabled:true}
        ]},
        {title:"Communication",items:[
            {label:"Announcements",path:"/volunteer/announcements",icon:"announcements",enabled:true}
        ]},
        {title:"Account",items:[
            {label:"My Profile",path:"/volunteer/profile",icon:"volunteers",enabled:true}
        ]}
    ] : [

        {
            title: "Workspace",

            items: [

                {
                    label: "Dashboard",
                    path: "/",
                    icon: "dashboard",
                    enabled: true
                }

            ]
        },

        {
            title: "Management",

            items: [

                {
                    label: "Volunteers",
                    path: "/volunteers",
                    icon: "volunteers",
                    enabled: true
                },

                {
                    label: "Skills",
                    path: "/skills",
                    icon: "skills",
                    enabled: true
                },

                {
                    label: "Events & Shifts",
                    path: "/events",
                    icon: "calendar",
                    enabled: true
                },

                {
                    label: "Volunteer Hours",
                    path: "/hours",
                    icon: "clock",
                    enabled: true
                }

            ]
        },

        {
            title: "Communication",

            items: [

                {
                    label: "Announcements",
                    path: "/announcements",
                    icon: "announcements",
                    enabled: true
                }

            ]
        },

        {
            title: "Account",

            items: [

                {
                    label: "My Account",
                    path: "/account",
                    icon: "settings",
                    enabled: true
                }

            ]
        }

    ];


    // ==================================================
    // CURRENT PAGE
    // ==================================================

    function getCurrentPath() {

        return window.location.pathname
            .replace(/\/+$/, "") || "/";

    }


    function isActivePage(path) {

        const currentPath = getCurrentPath();

        if (path === "/volunteer") return currentPath === path;
        if (path === "/") {
            return currentPath === "/";
        }

        return (
            currentPath === path ||
            currentPath.startsWith(`${path}/`)
        );

    }


    function getCurrentPageTitle() {

        for (const section of navigationSections) {

            for (const item of section.items) {

                if (
                    item.enabled &&
                    isActivePage(item.path)
                ) {

                    return item.label;

                }

            }

        }

        return "Dashboard";

    }


    // ==================================================
    // SIDEBAR PREFERENCES
    // ==================================================

    function getSidebarPreference() {

        try {

            return localStorage.getItem(
                STORAGE_KEY
            ) === "true";

        } catch {

            return false;

        }

    }


    function saveSidebarPreference(collapsed) {

        try {

            localStorage.setItem(
                STORAGE_KEY,
                String(collapsed)
            );

        } catch {

            // Navigation remains usable without storage.

        }

    }


    // ==================================================
    // NAVIGATION LINKS
    // ==================================================

    function createNavigationLink(item) {

        const active =
            item.enabled &&
            isActivePage(item.path);


        if (!item.enabled) {

            return `
                <li>
                    <span
                        class="rh-nav-link"
                        aria-disabled="true"
                        aria-label="${item.label} — Coming soon"
                        title="${item.label} — Coming soon"
                    >
                        <span class="rh-nav-icon">
                            ${getIcon(item.icon)}
                        </span>

                        <span class="rh-nav-label">
                            ${item.label}
                        </span>
                    </span>
                </li>
            `;

        }


        return `
            <li>

                <a
                    href="${item.path}"
                    class="rh-nav-link ${active ? "active" : ""}"
                    aria-label="${item.label}"
                    title="${item.label}"
                    ${active ? 'aria-current="page"' : ""}
                >

                    <span class="rh-nav-icon">
                        ${getIcon(item.icon)}
                    </span>

                    <span class="rh-nav-label">
                        ${item.label}
                    </span>

                </a>

            </li>
        `;

    }


    // ==================================================
    // NAVIGATION SECTIONS
    // ==================================================

    function createNavigationSections() {

        return navigationSections
            .map(section => `

                <div class="rh-nav-section">

                    <span class="rh-nav-section-title">
                        ${section.title}
                    </span>

                    <ul class="rh-nav-list">

                        ${section.items
                    .map(createNavigationLink)
                    .join("")}

                    </ul>

                </div>

            `)
            .join("");

    }


    // ==================================================
    // SIDEBAR
    // ==================================================

    function renderSidebar() {

        const container =
            document.getElementById("rh-sidebar");

        if (!container) {
            return;
        }


        container.innerHTML = `

            <a
                href="${portal?"/volunteer":"/"}"
                class="rh-brand"
                aria-label="Roundhouse dashboard"
            >

                <span class="rh-brand-logo">

                    ${getIcon("logo")}

                </span>

                <span class="rh-brand-content">

                    <span class="rh-brand-name">
                        Roundhouse
                    </span>

                    <span class="rh-brand-subtitle">
                        Volunteer Hub
                    </span>

                </span>

            </a>


            <nav
                class="rh-sidebar-body"
                aria-label="Main navigation"
            >

                ${createNavigationSections()}

            </nav>


            <div class="rh-sidebar-footer">

                <form
                    id="rh-logout-form"
                    action="/auth/logout"
                    method="POST"
                >

                    <input
                        type="hidden"
                        name="_csrf"
                        id="rh-logout-token"
                    >

                    <button
                        type="submit"
                        class="rh-nav-link rh-logout-btn"
                        aria-label="Logout"
                        title="Logout"
                    >

                        <span class="rh-nav-icon">

                            ${getIcon("logout")}

                        </span>

                        <span class="rh-nav-label">
                            Logout
                        </span>

                    </button>

                </form>

            </div>

        `;


        // Retrieve CSRF token from the protected HTML page.

        const csrfToken = document.querySelector(
            'meta[name="csrf-token"]'
        )?.content;


        const logoutToken =
            document.getElementById("rh-logout-token");


        if (
            csrfToken &&
            /^[a-f0-9]{64}$/.test(csrfToken)
        ) {

            logoutToken.value = csrfToken;

        } else {

            console.error(
                "Missing or invalid CSRF token."
            );

            const logoutButton =
                container.querySelector(
                    ".rh-logout-btn"
                );

            if (logoutButton) {
                logoutButton.disabled = true;
            }

        }

    }


    // ==================================================
    // TOP NAVIGATION
    // ==================================================

    function renderTopbar() {

        const container =
            document.getElementById("rh-topbar");

        if (!container) {
            return;
        }


        const pageTitle = getCurrentPageTitle();


        container.innerHTML = `

            <div class="rh-topbar-left">

                <button
                    type="button"
                    id="rh-sidebar-toggle"
                    class="rh-sidebar-toggle"
                    aria-label="Toggle navigation"
                    aria-controls="rh-sidebar"
                    aria-expanded="true"
                    title="Toggle navigation"
                >

                    ${getIcon("menu")}

                </button>


                <div class="rh-header-divider"></div>


                <div class="rh-breadcrumb">

                    <span class="rh-breadcrumb-root">
                        Roundhouse
                    </span>

                    <span class="rh-breadcrumb-separator">
                        ${getIcon("chevron")}
                    </span>

                    <span class="rh-breadcrumb-current">
                        ${pageTitle}
                    </span>

                </div>

            </div>


            <div class="rh-topbar-right">

                <div class="rh-header-account">

                    <span
                        class="rh-header-avatar"
                        id="rh-user-avatar"
                        aria-hidden="true"
                    >
                        ${portal?"V":"ST"}
                    </span>

                    <div class="rh-header-account-info">

                        <span
                            class="rh-header-account-name"
                            id="rh-user-name"
                        >
                            ${portal?"Volunteer":"Staff"}
                        </span>

                        <span class="rh-header-account-role">
                            ${portal?"Volunteer":"Staff workspace"}
                        </span>

                    </div>

                </div>

            </div>

        `;

    }


    // ==================================================
    // MOBILE OVERLAY
    // ==================================================

    function createOverlay() {

        if (
            document.getElementById(
                "rh-sidebar-overlay"
            )
        ) {
            return;
        }


        const overlay =
            document.createElement("div");

        overlay.id = "rh-sidebar-overlay";

        overlay.className =
            "rh-sidebar-overlay";

        overlay.setAttribute(
            "aria-hidden",
            "true"
        );

        document.body.appendChild(overlay);

    }


    // ==================================================
    // ACCESSIBILITY
    // ==================================================

    function updateNavigationState() {

        const toggle =
            document.getElementById(
                "rh-sidebar-toggle"
            );

        const sidebar =
            document.getElementById("rh-sidebar");


        if (!toggle || !sidebar) {
            return;
        }


        const isMobile = mobileQuery.matches;

        const isOpen =
            document.body.classList.contains(
                "rh-sidebar-open"
            );

        const isCollapsed =
            document.body.classList.contains(
                "rh-sidebar-collapsed"
            );


        const expanded = isMobile
            ? isOpen
            : !isCollapsed;


        toggle.setAttribute(
            "aria-expanded",
            String(expanded)
        );


        toggle.setAttribute(
            "aria-label",
            expanded
                ? "Collapse navigation"
                : "Expand navigation"
        );


        sidebar.inert = isMobile && !isOpen;

    }


    // ==================================================
    // MOBILE NAVIGATION
    // ==================================================

    function openMobileSidebar() {

        document.body.classList.add(
            "rh-sidebar-open"
        );

        updateNavigationState();


        const firstLink =
            document.querySelector(
                "#rh-sidebar a"
            );

        firstLink?.focus();

    }


    function closeMobileSidebar(
        restoreFocus = true
    ) {

        const wasOpen =
            document.body.classList.contains(
                "rh-sidebar-open"
            );


        document.body.classList.remove(
            "rh-sidebar-open"
        );


        if (restoreFocus && wasOpen) {

            document.getElementById(
                "rh-sidebar-toggle"
            )?.focus();

        }


        updateNavigationState();

    }


    // ==================================================
    // DESKTOP NAVIGATION
    // ==================================================

    function toggleDesktopSidebar() {

        const collapsed =
            document.body.classList.toggle(
                "rh-sidebar-collapsed"
            );


        saveSidebarPreference(collapsed);

        updateNavigationState();

    }


    // ==================================================
    // SIDEBAR TOGGLE
    // ==================================================

    function toggleSidebar() {

        if (mobileQuery.matches) {

            const isOpen =
                document.body.classList.contains(
                    "rh-sidebar-open"
                );


            if (isOpen) {

                closeMobileSidebar();

            } else {

                openMobileSidebar();

            }

            return;

        }


        toggleDesktopSidebar();

    }


    // ==================================================
    // RESPONSIVE BEHAVIOR
    // ==================================================

    function handleScreenChange() {

        document.body.classList.remove(
            "rh-sidebar-open"
        );


        if (mobileQuery.matches) {

            document.body.classList.remove(
                "rh-sidebar-collapsed"
            );

        } else {

            document.body.classList.toggle(
                "rh-sidebar-collapsed",
                getSidebarPreference()
            );

        }


        updateNavigationState();

    }


    // ==================================================
    // MOBILE KEYBOARD NAVIGATION
    // ==================================================

    function handleKeyboardNavigation(event) {

        if (
            !mobileQuery.matches ||
            !document.body.classList.contains(
                "rh-sidebar-open"
            )
        ) {
            return;
        }


        if (event.key === "Escape") {

            closeMobileSidebar();

            return;

        }


        if (event.key !== "Tab") {
            return;
        }


        const sidebar =
            document.getElementById("rh-sidebar");


        const focusableElements =
            sidebar.querySelectorAll(
                'a[href], button:not([disabled])'
            );


        if (!focusableElements.length) {
            return;
        }


        const firstElement =
            focusableElements[0];

        const lastElement =
            focusableElements[
            focusableElements.length - 1
            ];


        if (
            event.shiftKey &&
            document.activeElement === firstElement
        ) {

            event.preventDefault();

            lastElement.focus();

        } else if (
            !event.shiftKey &&
            document.activeElement === lastElement
        ) {

            event.preventDefault();

            firstElement.focus();

        }

    }


    // ==================================================
    // EVENT LISTENERS
    // ==================================================

    function initializeEvents() {

        const toggle =
            document.getElementById(
                "rh-sidebar-toggle"
            );


        const overlay =
            document.getElementById(
                "rh-sidebar-overlay"
            );


        toggle?.addEventListener(
            "click",
            toggleSidebar
        );


        overlay?.addEventListener(
            "click",
            () => closeMobileSidebar()
        );


        document.addEventListener(
            "keydown",
            handleKeyboardNavigation
        );


        mobileQuery.addEventListener(
            "change",
            handleScreenChange
        );

    }


    // ==================================================
    // INITIALIZATION
    // ==================================================

    function initializeNavigation() {

        const sidebar =
            document.getElementById("rh-sidebar");

        const topbar =
            document.getElementById("rh-topbar");


        if (!sidebar || !topbar) {
            return;
        }


        renderSidebar();

        renderTopbar();

        createOverlay();

        initializeEvents();

        handleScreenChange();

    }


    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeNavigation
        );

    } else {

        initializeNavigation();

    }

})();