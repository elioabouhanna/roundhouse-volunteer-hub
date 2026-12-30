"use strict";

require("dotenv").config();

const express = require("express");
const session = require("express-session");
const path = require("path");
const fs = require("fs/promises");


// ======================================================
// ROUTES
// ======================================================

const authRoutes =
    require("./routes/authRoutes");

const volunteerRoutes =
    require("./routes/volunteerRoutes");

const skillRoutes =
    require("./routes/skillRoutes");

const staffAccountRoutes =
    require("./routes/staffAccountRoutes");


// ======================================================
// AUTHENTICATION MIDDLEWARE
// ======================================================

const {
    requireStaff,
    requireVolunteer
} = require("./middleware/authMiddleware");


// ======================================================
// CSRF MIDDLEWARE
// ======================================================

const {
    getCsrfToken,
    requireCsrf
} = require("./middleware/csrfMiddleware");


// ======================================================
// APPLICATION CONFIGURATION
// ======================================================

const app = express();

const PORT = process.env.PORT || 3000;

const isProduction =
    process.env.NODE_ENV === "production";

const frontendPath = path.resolve(
    __dirname,
    "../frontend"
);

const assetsPath = path.join(
    frontendPath,
    "assets"
);


// ======================================================
// ENVIRONMENT VALIDATION
// ======================================================

if (!process.env.SESSION_SECRET) {

    throw new Error(
        "SESSION_SECRET is missing from the .env file"
    );

}


// ======================================================
// SECURITY CONFIGURATION
// ======================================================

app.disable("x-powered-by");

app.use((req, res, next) => {

    res.setHeader(
        "X-Content-Type-Options",
        "nosniff"
    );

    res.setHeader(
        "X-Frame-Options",
        "DENY"
    );

    res.setHeader(
        "Referrer-Policy",
        "strict-origin-when-cross-origin"
    );

    next();

});


// ======================================================
// STATIC FRONTEND ASSETS
// ======================================================

app.use(
    "/assets",

    express.static(assetsPath, {

        index: false,

        dotfiles: "deny",

        redirect: false,

        etag: true,

        maxAge: isProduction
            ? "1d"
            : 0

    })
);


// ======================================================
// REQUEST BODY PARSING
// ======================================================

app.use(express.urlencoded({

    extended: true,

    limit: "100kb"

}));

app.use(express.json({

    limit: "100kb"

}));


// ======================================================
// SESSION CONFIGURATION
// ======================================================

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


// ======================================================
// GLOBAL CSRF PROTECTION
// ======================================================

app.use(requireCsrf);
const inbox=require("./controllers/inbox");
const inboxAuth=require("./middleware/authMiddleware").requireAuth;
app.get("/api/inbox",inboxAuth,inbox.list);
app.put("/api/inbox",inboxAuth,inbox.read);
app.use("/vendor/leaflet",express.static(path.join(__dirname,"node_modules/leaflet/dist"),{index:false}));
app.use("/api/announcements",require("./routes/announcementRoutes"));
for(const page of ["announcements","account","analytics"]){
    app.get("/"+page,requireStaff,(req,res)=>sendPageWithCsrf(req,res,page+".html"));
}
app.use("/api/hours", require("./routes/hourRoutes"));
app.get("/hours", requireStaff, (req,res)=>sendPageWithCsrf(req,res,"hours.html"));

app.use("/api/events", require("./routes/eventRoutes"));
app.get("/events", requireStaff, (req, res) => sendPageWithCsrf(req, res, "events.html"));


// ======================================================
// HTML PAGE RENDERING
// ======================================================

async function sendPageWithCsrf(
    req,
    res,
    filename
) {

    try {

        const filePath = path.join(
            frontendPath,
            filename
        );

        const html = await fs.readFile(
            filePath,
            "utf8"
        );


        // Verify CSRF placeholder

        if (!html.includes("__CSRF_TOKEN__")) {

            throw new Error(
                `Missing CSRF placeholder in ${filename}`
            );

        }


        // Retrieve or generate CSRF token

        const token = getCsrfToken(req);


        const protectedHtml = html.replaceAll(
            "__CSRF_TOKEN__",
            token
        );


        // Prevent caching of protected pages

        res.set(
            "Cache-Control",
            "no-store"
        );


        return res
            .type("html")
            .send(protectedHtml);


    } catch (error) {

        console.error(
            "Page loading error:",
            error
        );

        return res
            .status(500)
            .send("Internal server error");

    }

}


// ======================================================
// AUTHENTICATION ROUTES
// ======================================================

app.use(
    "/auth",
    authRoutes
);


// ======================================================
// STAFF ACCOUNT API
// ======================================================

app.use(
    "/api/staff",
    staffAccountRoutes
);


// ======================================================
// VOLUNTEER MANAGEMENT API
// ======================================================

app.use(
    "/api/volunteers",
    volunteerRoutes
);


// ======================================================
// SKILLS MANAGEMENT API
// ======================================================

app.use(
    "/api/skills",
    skillRoutes
);


// ======================================================
// LOGIN PAGE
// ======================================================

app.get("/login", (req, res) => {

    return sendPageWithCsrf(
        req,
        res,
        "login.html"
    );

});


// ======================================================
// STAFF DASHBOARD
// ======================================================

app.get("/", requireStaff, (req, res) => {

    return sendPageWithCsrf(
        req,
        res,
        "index.html"
    );

});


// ======================================================
// VOLUNTEER MANAGEMENT PAGE
// ======================================================

app.get(
    "/volunteers",
    requireStaff,
    (req, res) => {

        return sendPageWithCsrf(
            req,
            res,
            "volunteers.html"
        );

    }
);


// ======================================================
// SKILLS MANAGEMENT PAGE
// ======================================================

app.get(
    "/skills",
    requireStaff,
    (req, res) => {

        return sendPageWithCsrf(
            req,
            res,
            "skills.html"
        );

    }
);


// ======================================================
// VOLUNTEER DASHBOARD
// ======================================================

const calendar=require("./utils/calendar");
const attendance=require("./controllers/attendance");
app.get("/vendor/jsqr.js",requireStaff,(req,res)=>res.sendFile(require.resolve("jsqr")));
app.post("/api/portal/pass/:id",requireVolunteer,attendance.issue);
app.post("/api/attendance/:id",requireStaff,attendance.scan);
const insights=require("./controllers/attendanceInsights");
app.get("/api/staff/overview",requireStaff,require("./controllers/overview").overview);
app.get("/api/staff/reports",requireStaff,require("./controllers/reports").get);
app.get("/api/attendance-summary",requireStaff,insights.staff);
app.get("/api/portal/attendance-summary",requireVolunteer,insights.mine);
app.put("/api/attendance-mark/:id",requireStaff,insights.mark);
const requests=require("./controllers/cancellations");
app.get("/api/portal/cancellations",requireVolunteer,requests.mine);
app.post("/api/portal/cancellations/:id",requireVolunteer,requests.create);
app.get("/api/cancellations",requireStaff,requests.list);
app.put("/api/cancellations/:id",requireStaff,requests.decide);
const reviews=require("./controllers/reviews");
app.get("/api/review-summary",requireStaff,reviews.summary);
app.get("/api/portal/reviews",requireVolunteer,reviews.mine);
app.put("/api/portal/reviews/:id",requireVolunteer,reviews.save);
app.get("/api/events/:id/reviews",requireStaff,reviews.staff);
calendar.mount(app,requireVolunteer);
const matching=require("./controllers/matchingController");
app.get("/api/portal/availability",requireVolunteer,matching.mine);
app.put("/api/portal/availability",requireVolunteer,matching.save);
app.get("/api/availability/:person",requireStaff,matching.staff);
app.get("/api/portal/certificate.pdf",requireVolunteer,require("./controllers/certificate").download);
const volunteerPasswordLimit=require("express-rate-limit").rateLimit({
    windowMs:15*60*1000,limit:8,standardHeaders:true,legacyHeaders:false,
    keyGenerator:req=>String(req.session.userId),
    message:{success:false,message:"Too many attempts. Try again in 15 minutes."}
});
app.put("/api/portal/password",requireVolunteer,volunteerPasswordLimit,require("./controllers/portalController").password);
app.get("/api/portal/me",requireVolunteer,require("./controllers/portalController").me);
app.get(["/volunteer","/volunteer/availability","/volunteer/shifts","/volunteer/hours","/volunteer/announcements","/volunteer/profile"],
    requireVolunteer,(req,res)=>sendPageWithCsrf(req,res,"portal.html"));

// API HEALTH CHECK
// ======================================================

app.get("/api/health", (req, res) => {

    return res.json({

        message:
            "Roundhouse Volunteer Hub API is running"

    });

});


// ======================================================
// START SERVER
// ======================================================

module.exports = app;
if (require.main === module) app.listen(PORT, () => {
    require("./utils/reminders").start();
    calendar.tick();setInterval(calendar.tick,60000).unref();

    console.log(
        `Roundhouse Volunteer Hub running on http://localhost:${PORT}`
    );

});