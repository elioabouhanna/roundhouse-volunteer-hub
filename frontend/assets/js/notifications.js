"use strict";

(function () {

    // ==================================================
    // ROUNDHOUSE VOLUNTEER HUB
    // Shared Notification System
    // ==================================================

    const MAX_NOTIFICATIONS = 4;

    const DEFAULT_DURATION = 4500;


    // ==================================================
    // NOTIFICATION TYPES
    // ==================================================

    const types = {

        success: {

            title: "Success",

            icon: `
                <circle cx="12" cy="12" r="9"></circle>
                <path d="M8 12l3 3 5-6"></path>
            `

        },

        error: {

            title: "Something went wrong",

            icon: `
                <circle cx="12" cy="12" r="9"></circle>
                <path d="M9 9l6 6"></path>
                <path d="M15 9l-6 6"></path>
            `

        },

        warning: {

            title: "Attention",

            icon: `
                <path d="M10.3 4.2L2.8 18a2 2 0 0 0 1.8 3h14.8a2 2 0 0 0 1.8-3L13.7 4.2a2 2 0 0 0-3.4 0z"></path>
                <path d="M12 9v4"></path>
                <path d="M12 17h.01"></path>
            `

        },

        info: {

            title: "Information",

            icon: `
                <circle cx="12" cy="12" r="9"></circle>
                <path d="M12 11v5"></path>
                <path d="M12 7h.01"></path>
            `

        }

    };


    // ==================================================
    // ACTIVE NOTIFICATIONS
    // ==================================================

    const activeNotifications = new Map();


    // ==================================================
    // CREATE NOTIFICATION CONTAINER
    // ==================================================

    function getContainer() {

        let container = document.getElementById(
            "rh-toast-container"
        );


        if (!container) {

            container = document.createElement("div");

            container.id = "rh-toast-container";

            container.className =
                "rh-toast-container";

            container.setAttribute(
                "aria-label",
                "Notifications"
            );

            document.body.appendChild(container);

        }


        return container;

    }


    // ==================================================
    // CREATE SVG ICON
    // ==================================================

    function createIcon(content) {

        return `
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
                focusable="false"
            >
                ${content}
            </svg>
        `;

    }


    // ==================================================
    // REMOVE NOTIFICATION
    // ==================================================

    function dismiss(toast, immediate = false) {

        const state =
            activeNotifications.get(toast);


        if (!state) {
            return;
        }


        window.clearTimeout(state.timer);

        activeNotifications.delete(toast);


        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;


        if (immediate || reducedMotion) {

            toast.remove();

            return;

        }


        toast.classList.add(
            "rh-toast-removing"
        );


        window.setTimeout(() => {

            toast.remove();

        }, 200);

    }


    // ==================================================
    // START DISMISSAL TIMER
    // ==================================================

    function startTimer(toast) {

        const state =
            activeNotifications.get(toast);


        if (!state || state.timer !== null) {
            return;
        }


        state.startedAt = performance.now();


        toast.classList.remove(
            "rh-toast-paused"
        );


        state.timer = window.setTimeout(
            () => dismiss(toast),
            state.remaining
        );

    }


    // ==================================================
    // PAUSE DISMISSAL TIMER
    // ==================================================

    function pauseTimer(toast) {

        const state =
            activeNotifications.get(toast);


        if (!state || state.timer === null) {
            return;
        }


        window.clearTimeout(state.timer);


        const elapsed =
            performance.now() - state.startedAt;


        state.remaining = Math.max(
            0,
            state.remaining - elapsed
        );


        state.timer = null;


        toast.classList.add(
            "rh-toast-paused"
        );

    }


    // ==================================================
    // RESUME DISMISSAL TIMER
    // ==================================================

    function resumeTimer(toast) {

        if (
            toast.matches(":hover") ||
            toast.contains(document.activeElement)
        ) {

            return;

        }


        startTimer(toast);

    }


    // ==================================================
    // DISPLAY NOTIFICATION
    // ==================================================

    function show(
        message,
        type = "info",
        options = {}
    ) {

        if (!Object.hasOwn(types, type)) {

            type = "info";

        }


        const configuration = types[type];

        const container = getContainer();


        const title =
            options.title || configuration.title;


        const duration =
            Number.isFinite(options.duration) &&
                options.duration > 0

                ? options.duration

                : DEFAULT_DURATION;


        // Limit the number of visible notifications.

        if (
            activeNotifications.size >=
            MAX_NOTIFICATIONS
        ) {

            const oldestToast =
                activeNotifications.keys().next().value;

            dismiss(oldestToast, true);

        }


        // Create notification card.

        const toast = document.createElement("div");

        toast.className =
            `rh-toast rh-toast-${type}`;


        toast.style.setProperty(
            "--toast-duration",
            `${duration}ms`
        );


        // Notification icon.

        const icon = document.createElement("span");

        icon.className = "rh-toast-icon";

        icon.innerHTML = createIcon(
            configuration.icon
        );


        // Notification content.

        const content =
            document.createElement("div");

        content.className = "rh-toast-content";


        content.setAttribute(
            "role",
            type === "error" ? "alert" : "status"
        );


        const notificationTitle =
            document.createElement("div");

        notificationTitle.className =
            "rh-toast-title";

        notificationTitle.textContent =
            String(title);


        const notificationMessage =
            document.createElement("p");

        notificationMessage.className =
            "rh-toast-message";

        notificationMessage.textContent =
            String(message);


        content.append(
            notificationTitle,
            notificationMessage
        );


        // Close button.

        const closeButton =
            document.createElement("button");

        closeButton.type = "button";

        closeButton.className =
            "rh-toast-close";

        closeButton.setAttribute(
            "aria-label",
            "Dismiss notification"
        );


        closeButton.innerHTML = createIcon(`
            <path d="M6 6l12 12"></path>
            <path d="M18 6L6 18"></path>
        `);


        closeButton.addEventListener(
            "click",
            () => dismiss(toast)
        );


        // Progress indicator.

        const progress =
            document.createElement("div");

        progress.className =
            "rh-toast-progress";

        progress.setAttribute(
            "aria-hidden",
            "true"
        );


        // Assemble notification.

        toast.append(
            icon,
            content,
            closeButton,
            progress
        );


        activeNotifications.set(toast, {

            timer: null,

            startedAt: 0,

            remaining: duration

        });


        // Pause while the user interacts with the toast.

        toast.addEventListener(
            "mouseenter",
            () => pauseTimer(toast)
        );


        toast.addEventListener(
            "mouseleave",
            () => resumeTimer(toast)
        );


        toast.addEventListener(
            "focusin",
            () => pauseTimer(toast)
        );


        toast.addEventListener(
            "focusout",
            () => {

                window.setTimeout(
                    () => resumeTimer(toast),
                    0
                );

            }
        );


        container.appendChild(toast);

        startTimer(toast);


        return {

            dismiss: () => dismiss(toast)

        };

    }


    // ==================================================
    // NOTIFICATION SHORTCUTS
    // ==================================================

    function success(message, options = {}) {

        return show(
            message,
            "success",
            options
        );

    }


    function error(message, options = {}) {

        return show(
            message,
            "error",
            {
                duration: 6500,
                ...options
            }
        );

    }


    function warning(message, options = {}) {

        return show(
            message,
            "warning",
            {
                duration: 5500,
                ...options
            }
        );

    }


    function info(message, options = {}) {

        return show(
            message,
            "info",
            options
        );

    }


    // ==================================================
    // CLEAR ALL NOTIFICATIONS
    // ==================================================

    function clearAll() {

        for (
            const toast of activeNotifications.keys()
        ) {

            dismiss(toast);

        }

    }


    // ==================================================
    // PUBLIC NOTIFICATION API
    // ==================================================

    window.RoundhouseNotify = Object.freeze({

        success,

        error,

        warning,

        info,

        clearAll

    });

})();