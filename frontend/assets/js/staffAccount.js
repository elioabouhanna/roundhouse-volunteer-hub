"use strict";

(function () {

    // ==================================================
    // ROUNDHOUSE VOLUNTEER HUB
    // Authenticated Staff Account
    // ==================================================


    // ==================================================
    // GENERATE ACCOUNT INITIALS
    // ==================================================

    function generateInitials(name) {

        if (
            typeof name !== "string" ||
            !name.trim()
        ) {

            return "ST";

        }


        const names = name
            .trim()
            .split(/\s+/);


        if (names.length === 1) {

            return names[0]
                .slice(0, 2)
                .toUpperCase();

        }


        const firstInitial =
            names[0].charAt(0);

        const lastInitial =
            names[names.length - 1].charAt(0);


        return (
            firstInitial + lastInitial
        ).toUpperCase();

    }


    // ==================================================
    // GET FIRST NAME
    // ==================================================

    function getFirstName(name) {

        if (
            typeof name !== "string" ||
            !name.trim()
        ) {

            return "";

        }


        return name
            .trim()
            .split(/\s+/)[0];

    }


    // ==================================================
    // TIME-BASED GREETING
    // ==================================================

    function getGreeting() {

        const hour = new Date().getHours();


        if (hour < 12) {

            return "Good morning";

        }


        if (hour < 18) {

            return "Good afternoon";

        }


        return "Good evening";

    }


    // ==================================================
    // UPDATE NAVIGATION ACCOUNT
    // ==================================================

    function updateNavigation(account) {

        const nameElement =
            document.getElementById("rh-user-name");


        const avatarElement =
            document.getElementById("rh-user-avatar");


        const roleElement =
            document.querySelector(
                ".rh-header-account-role"
            );


        if (nameElement) {

            nameElement.textContent =
                account.name;

            nameElement.title =
                account.name;

        }


        if (avatarElement) {

            avatarElement.textContent =
                generateInitials(account.name);

        }


        if (roleElement) {

            roleElement.textContent =
                "Staff";

        }

    }


    // ==================================================
    // UPDATE DASHBOARD GREETING
    // ==================================================

    function updateDashboardGreeting(account) {

        const greetingElement =
            document.getElementById(
                "dashboard-greeting"
            );


        // Other staff pages may not have a greeting.

        if (!greetingElement) {

            return;

        }


        const firstName =
            getFirstName(account.name);


        const greeting =
            getGreeting();


        greetingElement.textContent =
            firstName
                ? `${greeting}, ${firstName}`
                : greeting;

    }


    // ==================================================
    // RETRIEVE AUTHENTICATED STAFF ACCOUNT
    // ==================================================

    async function loadStaffAccount() {

        try {

            if (!window.RoundhouseAPI) {

                throw new Error(
                    "Shared API client is unavailable."
                );

            }


            const result =
                await window.RoundhouseAPI.get(
                    "/api/staff/me"
                );


            // Validate server response.

            if (
                !result?.success ||
                !result.data ||
                result.data.role !== "staff" ||
                typeof result.data.name !== "string" ||
                !result.data.name.trim()
            ) {

                throw new Error(
                    "Invalid staff account response."
                );

            }


            const account = result.data;


            // Update shared staff interface.

            updateNavigation(account);

            updateDashboardGreeting(account);


        } catch (error) {

            // The shared API client handles expired sessions.

            if (error.status === 401) {

                return;

            }


            console.error(
                "Unable to load staff account:",
                error.message
            );


            // Keep the interface usable if account
            // information is temporarily unavailable.

            if (window.RoundhouseNotify) {

                window.RoundhouseNotify.warning(
                    "Unable to load your account information."
                );

            }

        }

    }


    // ==================================================
    // INITIALIZATION
    // ==================================================

    window.addEventListener("rh:staff-changed",loadStaffAccount);
    function initializeStaffAccount() {

        const staffNavigation =
            document.getElementById("rh-sidebar");


        // Only execute on staff pages.

        if (!staffNavigation) {

            return;

        }


        loadStaffAccount();

    }


    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeStaffAccount
        );

    } else {

        initializeStaffAccount();

    }

})();