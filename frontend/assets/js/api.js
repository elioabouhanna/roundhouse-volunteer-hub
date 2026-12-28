"use strict";

(function () {

    // ==================================================
    // ROUNDHOUSE VOLUNTEER HUB
    // Shared API Client
    // ==================================================


    // ==================================================
    // CONFIGURATION
    // ==================================================

    const REQUEST_TIMEOUT = 15000;

    const SAFE_METHODS = [
        "GET",
        "HEAD",
        "OPTIONS"
    ];


    // ==================================================
    // CUSTOM API ERROR
    // ==================================================

    class ApiError extends Error {

        constructor(
            message,
            status = 0,
            data = null
        ) {

            super(message);

            this.name = "ApiError";
            this.status = status;
            this.data = data;

        }

    }


    // ==================================================
    // CSRF TOKEN
    // ==================================================

    function getCsrfToken() {

        const token = document.querySelector(
            'meta[name="csrf-token"]'
        )?.content;


        if (
            !token ||
            !/^[a-f0-9]{64}$/.test(token)
        ) {

            throw new ApiError(
                "Security token unavailable. Please refresh the page.",
                403
            );

        }


        return token;

    }


    // ==================================================
    // DEFAULT ERROR MESSAGES
    // ==================================================

    function getErrorMessage(status) {

        switch (status) {

            case 400:
                return "Please check the information provided.";

            case 401:
                return "Your session has expired. Please sign in again.";

            case 403:
                return "You do not have permission to perform this action.";

            case 404:
                return "The requested record could not be found.";

            case 409:
                return "This record conflicts with existing information.";

            case 422:
                return "Some information is invalid.";

            case 429:
                return "Too many requests. Please try again later.";

            case 500:
                return "An internal server error occurred.";

            case 503:
                return "The service is temporarily unavailable.";

            default:
                return "Something went wrong. Please try again.";

        }

    }


    // ==================================================
    // SESSION EXPIRATION
    // ==================================================

    let redirectingToLogin = false;


    function redirectToLogin() {

        if (redirectingToLogin) {
            return;
        }


        redirectingToLogin = true;

        window.location.replace("/login");

    }


    // ==================================================
    // BUILD REQUEST URL
    // ==================================================

    function buildUrl(endpoint, params = {}) {

        const url = new URL(
            endpoint,
            window.location.origin
        );


        // Restrict API requests to this application.

        if (
            url.origin !== window.location.origin ||
            !url.pathname.startsWith("/api/")
        ) {

            throw new ApiError(
                "Invalid API endpoint."
            );

        }


        for (const [key, value] of Object.entries(params)) {

            if (
                value !== undefined &&
                value !== null &&
                value !== ""
            ) {

                url.searchParams.set(
                    key,
                    String(value)
                );

            }

        }


        return url.toString();

    }


    // ==================================================
    // MAIN REQUEST FUNCTION
    // ==================================================

    async function request(
        endpoint,
        options = {}
    ) {

        const {

            method = "GET",

            data = null,

            params = {},

            timeout = REQUEST_TIMEOUT

        } = options;


        const requestMethod = method.toUpperCase();

        const url = buildUrl(
            endpoint,
            params
        );


        const headers = {

            "Accept": "application/json"

        };


        // Automatically secure state-changing requests.

        if (!SAFE_METHODS.includes(requestMethod)) {

            headers["X-CSRF-Token"] = getCsrfToken();

        }


        const controller = new AbortController();


        const requestOptions = {

            method: requestMethod,

            headers,

            credentials: "same-origin",

            cache: "no-store",

            signal: controller.signal

        };


        // Attach JSON body when required.

        if (
            data !== null &&
            !SAFE_METHODS.includes(requestMethod)
        ) {

            headers["Content-Type"] =
                "application/json";

            requestOptions.body =
                JSON.stringify(data);

        }


        const timeoutId = window.setTimeout(
            () => controller.abort(),
            timeout
        );


        try {

            const response = await fetch(
                url,
                requestOptions
            );


            // Handle expired authentication sessions.

            if (
                response.status === 401 ||
                (
                    response.redirected &&
                    new URL(response.url).pathname === "/login"
                )
            ) {

                redirectToLogin();

                throw new ApiError(
                    "Your session has expired.",
                    401
                );

            }


            // Handle successful requests without content.

            if (response.status === 204) {

                return {
                    success: true
                };

            }


            const contentType =
                response.headers.get("content-type") || "";


            let result = null;


            if (
                contentType.includes("application/json")
            ) {

                try {

                    result = await response.json();

                } catch {

                    throw new ApiError(
                        "The server returned an invalid response.",
                        response.status
                    );

                }

            } else {

                const text = await response.text();


                // Handle CSRF validation errors.

                if (
                    response.status === 403 &&
                    text.includes("Invalid CSRF token")
                ) {

                    throw new ApiError(
                        "Your security token has expired. Please refresh the page.",
                        403
                    );

                }


                if (!response.ok) {

                    throw new ApiError(
                        getErrorMessage(response.status),
                        response.status
                    );

                }


                throw new ApiError(
                    "Unexpected response from the server.",
                    response.status
                );

            }


            // Handle backend validation and database errors.

            if (
                !response.ok ||
                result?.success === false
            ) {

                const message =

                    response.status < 500 &&
                        typeof result?.message === "string" &&
                        result.message.trim()

                        ? result.message

                        : getErrorMessage(response.status);


                throw new ApiError(
                    message,
                    response.status,
                    result
                );

            }


            return result;


        } catch (error) {

            if (error instanceof ApiError) {

                throw error;

            }


            if (error.name === "AbortError") {

                throw new ApiError(
                    "The request timed out. Please try again."
                );

            }


            if (!navigator.onLine) {

                throw new ApiError(
                    "You appear to be offline. Check your connection."
                );

            }


            throw new ApiError(
                "Unable to connect to the server. Please try again."
            );


        } finally {

            window.clearTimeout(timeoutId);

        }

    }


    // ==================================================
    // GET REQUEST
    // ==================================================

    function get(endpoint, params = {}) {

        return request(endpoint, {

            method: "GET",

            params

        });

    }


    // ==================================================
    // POST REQUEST
    // ==================================================

    function post(endpoint, data = {}) {

        return request(endpoint, {

            method: "POST",

            data

        });

    }


    // ==================================================
    // PUT REQUEST
    // ==================================================

    function put(endpoint, data = {}) {

        return request(endpoint, {

            method: "PUT",

            data

        });

    }


    // ==================================================
    // PATCH REQUEST
    // ==================================================

    function patch(endpoint, data = {}) {

        return request(endpoint, {

            method: "PATCH",

            data

        });

    }


    // ==================================================
    // DELETE REQUEST
    // ==================================================

    function remove(endpoint, data = null) {

        return request(endpoint, {

            method: "DELETE",

            data

        });

    }


    // ==================================================
    // PUBLIC API
    // ==================================================

    window.RoundhouseAPI = Object.freeze({

        get,

        post,

        put,

        patch,

        delete: remove,

        getCsrfToken,

        ApiError

    });

})();