"use strict";

(function () {

    // ==================================================
    // ROUNDHOUSE VOLUNTEER HUB
    // Login Page
    // ==================================================


    function initializeLogin() {

        // ==============================================
        // DOM ELEMENTS
        // ==============================================

        const loginForm =
            document.getElementById("login-form");

        const emailInput =
            document.getElementById("email");

        const passwordInput =
            document.getElementById("password");

        const passwordToggle =
            document.getElementById("password-toggle");

        const eyeOpenIcon =
            document.getElementById("eye-open");

        const eyeClosedIcon =
            document.getElementById("eye-closed");

        const submitButton =
            document.getElementById("login-submit");

        const submitText =
            document.getElementById("login-submit-text");

        const submitIcon =
            document.getElementById("login-submit-icon");

        const submitSpinner =
            document.getElementById("login-spinner");

        const errorBox =
            document.getElementById("login-error");

        const errorMessage =
            document.getElementById("login-error-message");

        const currentYear =
            document.getElementById("current-year");


        // ==============================================
        // VALIDATE PAGE ELEMENTS
        // ==============================================

        if (
            !loginForm ||
            !emailInput ||
            !passwordInput ||
            !passwordToggle ||
            !eyeOpenIcon ||
            !eyeClosedIcon ||
            !submitButton ||
            !submitText ||
            !submitIcon ||
            !submitSpinner ||
            !errorBox ||
            !errorMessage
        ) {

            console.error(
                "Unable to initialize the login page."
            );

            return;

        }


        // ==============================================
        // STATE
        // ==============================================

        const warning = document.getElementById("caps-warning");
        const forgot = document.getElementById("forgot");
        const help = document.getElementById("login-help");
        if (warning && forgot && help) {
            const checkCaps = event => {
                warning.hidden = !event.getModifierState("CapsLock");
            };
            passwordInput.addEventListener("keydown", checkCaps);
            passwordInput.addEventListener("keyup", checkCaps);
            passwordInput.addEventListener("blur", () => { warning.hidden = true; });
            function dismissResetHelp() {
                if (help.open) help.close();
                help.style.removeProperty("margin-top");
                help.style.removeProperty("max-height");
                forgot.setAttribute("aria-expanded", "false");
            }
            function backToEmail() {
                dismissResetHelp();
                emailInput.focus();
            }
            emailInput.addEventListener("focus", dismissResetHelp);
            emailInput.addEventListener("input", dismissResetHelp);
            forgot.addEventListener("click", () => {
                help.showModal();
                const field = emailInput.getBoundingClientRect();
                const panel = help.getBoundingClientRect();
                if (panel.right > field.left && panel.left < field.right && panel.top < field.bottom) {
                    const below = window.innerHeight - field.bottom - 22;
                    const above = field.top - 22;
                    const useBelow = below >= panel.height || below >= above;
                    const room = Math.max(120, useBelow ? below : above);
                    const top = useBelow ? field.bottom + 10 : field.top - 10 - Math.min(room, panel.height);
                    help.style.maxHeight = room + "px";
                    help.style.marginTop = Math.max(8, top) + "px";
                }
                forgot.setAttribute("aria-expanded", "true");
            });
            help.addEventListener("cancel", event => {
                event.preventDefault();
                backToEmail();
            });
            help.addEventListener("click", event => {
                if (event.target !== help) return;
                const rect = help.getBoundingClientRect();
                if (event.clientX < rect.left || event.clientX > rect.right ||
                    event.clientY < rect.top || event.clientY > rect.bottom) backToEmail();
            });
            document.getElementById("close-help").addEventListener("click", backToEmail);
            document.getElementById("return-login").addEventListener("click", backToEmail);
        }

        let isSubmitting = false;

        let currentError = null;


        // ==============================================
        // CURRENT YEAR
        // ==============================================

        if (currentYear) {

            currentYear.textContent =
                new Date().getFullYear();

        }


        // ==============================================
        // DISPLAY ERROR
        // ==============================================

        function showError(message, type = "validation") {

            currentError = type;

            errorMessage.textContent = message;

            errorBox.hidden = false;

        }


        // ==============================================
        // CLEAR ERROR
        // ==============================================

        function clearError() {

            // Keep rate-limit warnings visible.

            if (currentError === "limited") {
                return;
            }


            currentError = null;

            errorMessage.textContent = "";

            errorBox.hidden = true;

            emailInput.removeAttribute(
                "aria-invalid"
            );

            passwordInput.removeAttribute(
                "aria-invalid"
            );

        }


        // ==============================================
        // BACKEND LOGIN ERRORS
        // ==============================================

        function handleLoginErrors() {

            const url = new URL(
                window.location.href
            );

            const error =
                url.searchParams.get("error");


            if (!error) {
                return;
            }


            switch (error) {

                case "invalid":

                    showError(
                        "Incorrect email address or password. Please try again.",
                        "invalid"
                    );

                    break;


                case "missing":

                    showError(
                        "Please enter your email address and password.",
                        "missing"
                    );

                    break;


                case "expired":
                    showError("Your sign-in form expired. Please sign in again.", "expired");
                    break;

                case "limited":

                    showError(
                        "Too many sign-in attempts. Please wait before trying again.",
                        "limited"
                    );

                    break;


                default:

                    showError(
                        "Unable to sign in. Please try again.",
                        "unknown"
                    );

            }


            // Remove the error parameter from the URL
            // without reloading the page.

            url.searchParams.delete("error");

            window.history.replaceState(
                null,
                "",
                url.pathname + url.search + url.hash
            );

        }


        // ==============================================
        // PASSWORD VISIBILITY
        // ==============================================

        function setPasswordVisibility(visible) {

            passwordInput.type =
                visible ? "text" : "password";


            eyeOpenIcon.hidden = visible;

            eyeClosedIcon.hidden = !visible;


            passwordToggle.setAttribute(
                "aria-pressed",
                String(visible)
            );


            passwordToggle.setAttribute(
                "aria-label",
                visible
                    ? "Hide password"
                    : "Show password"
            );


            passwordToggle.title =
                visible
                    ? "Hide password"
                    : "Show password";

        }


        function togglePasswordVisibility() {

            const currentlyHidden =
                passwordInput.type === "password";


            setPasswordVisibility(
                currentlyHidden
            );

        }


        // ==============================================
        // LOADING STATE
        // ==============================================

        function setLoading(loading) {

            isSubmitting = loading;

            submitButton.disabled = loading;

            passwordToggle.disabled = loading;


            submitButton.setAttribute(
                "aria-busy",
                String(loading)
            );


            submitText.textContent =
                loading
                    ? "Signing in..."
                    : "Sign in";


            submitSpinner.hidden = !loading;

            submitIcon.hidden = loading;


            // Read-only fields are still included
            // when the form is submitted.

            emailInput.readOnly = loading;

            passwordInput.readOnly = loading;

        }


        // ==============================================
        // FORM VALIDATION
        // ==============================================

        function validateForm() {

            const email =
                emailInput.value.trim();

            const password =
                passwordInput.value;


            // Remove surrounding email whitespace.

            emailInput.value = email;


            // Validate email presence.

            if (!email) {

                emailInput.focus();

                emailInput.setAttribute(
                    "aria-invalid",
                    "true"
                );

                showError(
                    "Please enter your email address."
                );

                return false;

            }


            // Validate email format.

            if (!emailInput.validity.valid) {

                emailInput.focus();

                emailInput.setAttribute(
                    "aria-invalid",
                    "true"
                );

                showError(
                    "Please enter a valid email address."
                );

                return false;

            }


            // Validate password presence.
            // Preserve the original password value.

            if (!password.trim()) {

                passwordInput.focus();

                passwordInput.setAttribute(
                    "aria-invalid",
                    "true"
                );

                showError(
                    "Please enter your password."
                );

                return false;

            }


            // Verify that the CSRF token is available.

            const csrfInput =
                loginForm.querySelector(
                    'input[name="_csrf"]'
                );


            if (
                !csrfInput ||
                !/^[a-f0-9]{64}$/.test(csrfInput.value)
            ) {

                showError(
                    "Your security token is unavailable. Please refresh the page.",
                    "security"
                );

                return false;

            }


            return true;

        }


        // ==============================================
        // FORM SUBMISSION
        // ==============================================

        function handleSubmit(event) {

            // Prevent duplicate submissions.

            if (isSubmitting) {

                event.preventDefault();

                return;

            }


            clearError();


            if (!validateForm()) {

                event.preventDefault();

                return;

            }


            // Hide password before submitting.

            setPasswordVisibility(false);


            // Display loading state.

            setLoading(true);


            // Allow the browser to submit the form
            // normally to POST /auth/login.
            //
            // The backend handles authentication,
            // session creation and role redirection.

        }


        // ==============================================
        // EVENT LISTENERS
        // ==============================================

        passwordToggle.addEventListener(
            "click",
            togglePasswordVisibility
        );


        loginForm.addEventListener(
            "submit",
            handleSubmit
        );


        // Clear previous errors when correcting input.

        emailInput.addEventListener(
            "input",
            clearError
        );


        passwordInput.addEventListener(
            "input",
            clearError
        );


        emailInput.addEventListener(
            "focus",
            clearError
        );


        passwordInput.addEventListener(
            "focus",
            clearError
        );


        // Reset loading state when returning through
        // the browser's back or forward navigation.

        window.addEventListener(
            "pageshow",
            event => {

                setLoading(false);

                setPasswordVisibility(false);


                if (event.persisted) {

                    passwordInput.value = "";

                }

            }
        );


        // ==============================================
        // INITIALIZATION
        // ==============================================

        setPasswordVisibility(false);

        setLoading(false);

        handleLoginErrors();

    }


    // ==================================================
    // INITIALIZE AFTER DOM IS READY
    // ==================================================

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeLogin
        );

    } else {

        initializeLogin();

    }

})();