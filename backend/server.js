
require("dotenv").config();

const express = require("express");
const session = require("express-session");
const path = require("path");
const fs = require("fs/promises");


// ROUTES
const authRoutes = require("./routes/authRoutes");
const volunteerRoutes = require("./routes/volunteerRoutes");
const skillRoutes = require("./routes/skillRoutes");


// AUTHENTICATION MIDDLEWARE
const {
    requireStaff,
    requireVolunteer
} = require("./middleware/authMiddleware");


// CSRF MIDDLEWARE
const {
    getCsrfToken,
    requireCsrf
} = require("./middleware/csrfMiddleware");


const app = express();

const frontendPath = path.join(
    __dirname,
    "../frontend"
);

const isProduction =
    process.env.NODE_ENV === "production";


// VALIDATE ENVIRONMENT CONFIGURATION
if (!process.env.SESSION_SECRET) {

    throw new Error(
        "SESSION_SECRET is missing from the .env file"
    );

}


// SECURITY CONFIGURATION
app.disable("x-powered-by");


// REQUEST BODY PARSING
app.use(express.urlencoded({
    extended: true
}));

app.use(express.json());


// SESSION CONFIGURATION
app.use(session({

    secret: process.env.SESSION_SECRET,

    resave: false,

    saveUninitialized: false,

    cookie: {

        httpOnly: true,

        sameSite: "lax",

        secure: isProduction,

        maxAge: 1000 * 60 * 60 * 2,

        path: "/"

    }

}));


// GLOBAL CSRF PROTECTION
app.use(requireCsrf);


// SERVE HTML PAGES WITH CSRF TOKEN
async function sendPageWithCsrf(req, res, filename) {

    try {

        const html = await fs.readFile(

            path.join(frontendPath, filename),

            "utf8"

        );


        if (!html.includes("__CSRF_TOKEN__")) {

            throw new Error(
                `Missing CSRF placeholder in ${filename}`
            );

        }


        const token = getCsrfToken(req);

        const protectedHtml = html.replaceAll(
            "__CSRF_TOKEN__",
            token
        );


        res.set("Cache-Control", "no-store");

        return res.type("html").send(protectedHtml);


    } catch (error) {

        console.error(
            "Page loading error:",
            error
        );

        return res.status(500).send(
            "Internal server error"
        );

    }

}


// REGISTER API ROUTES
app.use("/auth", authRoutes);

app.use("/api/volunteers", volunteerRoutes);

app.use("/api/skills", skillRoutes);


// LOGIN PAGE
app.get("/login", (req, res) => {

    return sendPageWithCsrf(
        req,
        res,
        "login.html"
    );

});


// STAFF DASHBOARD
app.get("/", requireStaff, (req, res) => {

    return sendPageWithCsrf(
        req,
        res,
        "index.html"
    );

});


// VOLUNTEER MANAGEMENT PAGE
app.get("/volunteers", requireStaff, (req, res) => {

    return sendPageWithCsrf(
        req,
        res,
        "volunteers.html"
    );

});


// SKILLS MANAGEMENT PAGE
app.get("/skills", requireStaff, (req, res) => {

    return sendPageWithCsrf(
        req,
        res,
        "skills.html"
    );

});


// VOLUNTEER DASHBOARD
app.get("/volunteer", requireVolunteer, (req, res) => {

    const token = getCsrfToken(req);

    return res.send(`
        <!DOCTYPE html>
        <html lang="en">

        <head>

            <meta charset="UTF-8">

            <meta name="viewport"
                  content="width=device-width, initial-scale=1">

            <title>Volunteer Dashboard</title>

        </head>

        <body>

            <h1>Volunteer dashboard coming next</h1>

            <form action="/auth/logout" method="POST">

                <input type="hidden"
                       name="_csrf"
                       value="${token}">

                <button type="submit">
                    Logout
                </button>

            </form>

        </body>

        </html>
    `);

});


// API HEALTH CHECK
app.get("/api/health", (req, res) => {

    return res.json({

        message:
            "Roundhouse Volunteer Hub API is running"

    });

});


// START SERVER
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {

    console.log(
        `Server running on http://localhost:${PORT}`
    );

});
