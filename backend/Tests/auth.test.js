
const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcrypt");

const {
    createPasswordFingerprint
} = require("../utils/passwordFingerprint");


// MOCK DATABASE MODELS
const models = {
    StaffUser: {
        async findOne() { return null; },
        async findByPk() { return null; }
    },

    VolunteerAccount: {
        async findOne() { return null; }
    },

    Volunteer: {}
};


// REPLACE DATABASE MODELS DURING UNIT TESTING
const modelsPath = require.resolve("../models");

require.cache[modelsPath] = {
    id: modelsPath,
    filename: modelsPath,
    loaded: true,
    exports: models
};


const authController =
    require("../controllers/authController");

const {
    requireAuth,
    requireStaff,
    requireVolunteer
} = require("../middleware/authMiddleware");


// TEST CREDENTIALS
const password = "TestPassword123!";
const newPassword = "NewTestPassword456!";

const passwordHash = bcrypt.hashSync(password, 4);
const newPasswordHash = bcrypt.hashSync(newPassword, 4);

const passwordFingerprint =
    createPasswordFingerprint(passwordHash);

const newPasswordFingerprint =
    createPasswordFingerprint(newPasswordHash);


// MOCK STAFF ACCOUNT
const staff = {
    user_id: 1,
    name: "Test Staff",
    email: "staff@example.com",
    password_hash: passwordHash
};


// MOCK VOLUNTEER ACCOUNT
function createVolunteerAccount(
    status = "active",
    hash = passwordHash
) {

    return {
        account_id: 1,
        volunteer_id: 1,
        email: "volunteer@example.com",
        password_hash: hash,

        volunteer: {
            volunteer_id: 1,
            first_name: "Test",
            last_name: "Volunteer",
            status
        }
    };

}


// CREATE A VALID VOLUNTEER SESSION
function createVolunteerSession(overrides = {}) {

    return {
        userId: 1,
        volunteerId: 1,
        role: "volunteer",
        name: "Test Volunteer",
        passwordFingerprint,
        ...overrides
    };

}


// SIMULATE HTTP REQUEST AND SESSION
function createRequest(body = {}, sessionData = {}) {

    const req = { body };

    function createSession(data = {}) {

        return {
            ...data,

            regenerate(callback) {
                req.session = createSession();
                callback(null);
            },

            save(callback) {
                callback(null);
            },

            destroy(callback) {
                req.session = null;
                callback(null);
            }
        };

    }

    req.session = createSession(sessionData);

    return req;

}


// SIMULATE HTTP RESPONSE
function createResponse() {

    return {
        statusCode: 200,
        redirectUrl: null,
        message: null,
        cookieCleared: false,
        headers: {},

        redirect(url) {
            this.statusCode = 302;
            this.redirectUrl = url;
            return this;
        },

        status(code) {
            this.statusCode = code;
            return this;
        },

        send(message) {
            this.message = message;
            return this;
        },

        clearCookie() {
            this.cookieCleared = true;
            return this;
        },

        set(name, value) {
            this.headers[name] = value;
            return this;
        }
    };

}


// ============================================
// LOGIN TESTS
// ============================================


// TEST 1 - Successful staff login
test("Staff can log in with valid credentials", async (t) => {

    t.mock.method(
        models.StaffUser,
        "findOne",
        async () => staff
    );

    const req = createRequest({
        email: staff.email,
        password
    });

    const res = createResponse();

    await authController.login(req, res);

    assert.equal(req.session.role, "staff");
    assert.equal(req.session.userId, 1);
    assert.equal(req.session.name, "Test Staff");
    assert.equal(req.session.passwordFingerprint, passwordFingerprint);
    assert.equal(res.redirectUrl, "/");

});


// TEST 2 - Successful volunteer login
test("Active volunteer can log in", async (t) => {

    t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async () => createVolunteerAccount()
    );

    const req = createRequest({
        email: "volunteer@example.com",
        password
    });

    const res = createResponse();

    await authController.login(req, res);

    assert.equal(req.session.role, "volunteer");
    assert.equal(req.session.userId, 1);
    assert.equal(req.session.volunteerId, 1);

    assert.equal(
        req.session.passwordFingerprint,
        passwordFingerprint
    );

    assert.match(
        req.session.passwordFingerprint,
        /^[a-f0-9]{64}$/
    );

    assert.notEqual(
        req.session.passwordFingerprint,
        passwordHash
    );

    assert.equal(req.session.password_hash, undefined);
    assert.equal(req.session.password, undefined);
    assert.equal(res.redirectUrl, "/volunteer");

});


// TEST 3 - Inactive volunteer login
test("Inactive volunteer cannot log in", async (t) => {

    t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async () => createVolunteerAccount("inactive")
    );

    const req = createRequest({
        email: "volunteer@example.com",
        password
    });

    const res = createResponse();

    await authController.login(req, res);

    assert.equal(res.redirectUrl, "/login?error=invalid");
    assert.equal(req.session.userId, undefined);
    assert.equal(req.session.role, undefined);

});


// TEST 4 - Incorrect password
test("Incorrect password is rejected", async (t) => {

    // Mock each database method only once
    t.mock.method(
        models.StaffUser,
        "findOne",
        async (options) => {

            return options.where.email === staff.email
                ? staff
                : null;

        }
    );

    t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async (options) => {

            return options.where.email === "volunteer@example.com"
                ? createVolunteerAccount()
                : null;

        }
    );


    // Check incorrect staff password
    const staffReq = createRequest({
        email: staff.email,
        password: "IncorrectPassword123!"
    });

    const staffRes = createResponse();

    await authController.login(staffReq, staffRes);

    assert.equal(
        staffRes.redirectUrl,
        "/login?error=invalid"
    );

    assert.equal(staffReq.session.userId, undefined);


    // Check incorrect volunteer password
    const volunteerReq = createRequest({
        email: "volunteer@example.com",
        password: "IncorrectPassword123!"
    });

    const volunteerRes = createResponse();

    await authController.login(volunteerReq, volunteerRes);

    assert.equal(
        volunteerRes.redirectUrl,
        "/login?error=invalid"
    );

    assert.equal(volunteerReq.session.userId, undefined);

});


// TEST 5 - Missing credentials
test("Missing credentials are rejected", async () => {

    const invalidBodies = [
        {},
        { email: "staff@example.com" },
        { password },
        { email: "", password },
        { email: "staff@example.com", password: "" },
        { email: "   ", password },
        { email: "staff@example.com", password: "   " }
    ];

    for (const body of invalidBodies) {

        const req = createRequest(body);
        const res = createResponse();

        await authController.login(req, res);

        assert.equal(
            res.redirectUrl,
            "/login?error=missing"
        );

        assert.equal(req.session.userId, undefined);

    }

});


// TEST 6 - Invalid credential types
test("Invalid credential types are rejected safely", async () => {

    const invalidBodies = [
        { email: 123, password },
        { email: null, password },
        { email: [], password },
        { email: {}, password },
        { email: "staff@example.com", password: 123 },
        { email: "staff@example.com", password: null },
        { email: "staff@example.com", password: [] },
        { email: "staff@example.com", password: {} }
    ];

    for (const body of invalidBodies) {

        const req = createRequest(body);
        const res = createResponse();

        await authController.login(req, res);

        assert.equal(
            res.redirectUrl,
            "/login?error=missing"
        );

        assert.equal(req.session.userId, undefined);

    }

});


// TEST 7 - Missing request body
test("Missing request body is handled safely", async () => {

    const req = createRequest();

    delete req.body;

    const res = createResponse();

    await authController.login(req, res);

    assert.equal(
        res.redirectUrl,
        "/login?error=missing"
    );

    assert.equal(req.session.userId, undefined);

});


// ============================================
// LOGOUT TESTS
// ============================================


// TEST 8 - Successful logout
test("Logout destroys the session and clears the cookie", () => {

    const req = createRequest({}, {
        userId: 1,
        passwordFingerprint, role: "staff"
    });

    const res = createResponse();

    authController.logout(req, res);

    assert.equal(req.session, null);
    assert.equal(res.cookieCleared, true);
    assert.equal(res.redirectUrl, "/login");

});


// ============================================
// AUTHORIZATION TESTS
// ============================================


// TEST 9 - Unauthenticated access
test("Unauthenticated users cannot access protected pages", async () => {

    const req = createRequest();
    const res = createResponse();

    let allowed = false;

    await requireAuth(req, res, () => {
        allowed = true;
    });

    assert.equal(allowed, false);
    assert.equal(res.redirectUrl, "/login");

});


// TEST 10 - Staff-only access
test("Volunteer cannot access staff pages", async (t) => {

    t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async () => createVolunteerAccount()
    );

    const req = createRequest(
        {},
        createVolunteerSession()
    );

    const res = createResponse();

    let allowed = false;

    await requireStaff(req, res, () => {
        allowed = true;
    });

    assert.equal(allowed, false);
    assert.equal(res.statusCode, 403);
    assert.equal(res.redirectUrl, null);
    assert.equal(req.session.role, "volunteer");

});


// TEST 11 - Volunteer-only access
test("Staff cannot access volunteer pages", async (t) => {

    t.mock.method(
        models.StaffUser,
        "findByPk",
        async () => staff
    );

    const req = createRequest({}, {
        userId: 1,
        passwordFingerprint, role: "staff"
    });

    const res = createResponse();

    let allowed = false;

    await requireVolunteer(req, res, () => {
        allowed = true;
    });

    assert.equal(allowed, false);
    assert.equal(res.statusCode, 403);
    assert.equal(req.session.role, "staff");

});


// TEST 12 - Active volunteer session
test("Active volunteer can access volunteer pages", async (t) => {

    t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async () => createVolunteerAccount()
    );

    const req = createRequest(
        {},
        createVolunteerSession()
    );

    const res = createResponse();

    let allowed = false;

    await requireVolunteer(req, res, () => {
        allowed = true;
    });

    assert.equal(allowed, true);
    assert.equal(res.redirectUrl, null);
    assert.equal(res.statusCode, 200);

    assert.equal(
        res.headers["Cache-Control"],
        "no-store"
    );

});


// TEST 13 - Deactivated volunteer session
test("Deactivated volunteer loses their existing session", async (t) => {

    t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async () => createVolunteerAccount("inactive")
    );

    const req = createRequest(
        {},
        createVolunteerSession()
    );

    const res = createResponse();

    let allowed = false;

    await requireVolunteer(req, res, () => {
        allowed = true;
    });

    assert.equal(allowed, false);
    assert.equal(req.session, null);
    assert.equal(res.cookieCleared, true);
    assert.equal(res.redirectUrl, "/login");

});


// TEST 14 - Deleted staff account
test("Deleted staff account loses access", async () => {

    const req = createRequest({}, {
        userId: 999,
        passwordFingerprint, role: "staff"
    });

    const res = createResponse();

    let allowed = false;

    await requireStaff(req, res, () => {
        allowed = true;
    });

    assert.equal(allowed, false);
    assert.equal(req.session, null);
    assert.equal(res.cookieCleared, true);
    assert.equal(res.redirectUrl, "/login");

});


// ============================================
// PASSWORD FINGERPRINT AND RESET TESTS
// ============================================


// TEST 15 - Missing password fingerprint
test("Volunteer session without password fingerprint is rejected", async (t) => {

    t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async () => createVolunteerAccount()
    );

    const req = createRequest({}, {
        userId: 1,
        volunteerId: 1,
        role: "volunteer"
    });

    const res = createResponse();

    let allowed = false;

    await requireVolunteer(req, res, () => {
        allowed = true;
    });

    assert.equal(allowed, false);
    assert.equal(req.session, null);
    assert.equal(res.cookieCleared, true);
    assert.equal(res.redirectUrl, "/login");

});


// TEST 16 - Incorrect password fingerprint
test("Volunteer session with incorrect password fingerprint is rejected", async (t) => {

    t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async () => createVolunteerAccount()
    );

    const req = createRequest(
        {},
        createVolunteerSession({
            passwordFingerprint: "0".repeat(64)
        })
    );

    const res = createResponse();

    let allowed = false;

    await requireVolunteer(req, res, () => {
        allowed = true;
    });

    assert.equal(allowed, false);
    assert.equal(req.session, null);
    assert.equal(res.cookieCleared, true);
    assert.equal(res.redirectUrl, "/login");

});


// TEST 17 - Password reset invalidates old session
test("Password reset invalidates existing volunteer session", async (t) => {

    let currentHash = passwordHash;

    t.mock.method(
        models.StaffUser,
        "findOne",
        async () => null
    );

    t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async () => createVolunteerAccount(
            "active",
            currentHash
        )
    );


    // Volunteer logs in using original password
    const req = createRequest({
        email: "volunteer@example.com",
        password
    });

    const loginRes = createResponse();

    await authController.login(req, loginRes);

    assert.equal(loginRes.redirectUrl, "/volunteer");

    assert.equal(
        req.session.passwordFingerprint,
        passwordFingerprint
    );


    // Verify session before password reset
    const beforeResetRes = createResponse();

    let allowedBefore = false;

    await requireVolunteer(req, beforeResetRes, () => {
        allowedBefore = true;
    });

    assert.equal(allowedBefore, true);


    // Simulate staff resetting the database password
    currentHash = newPasswordHash;


    // Existing session must now be invalid
    const afterResetRes = createResponse();

    let allowedAfter = false;

    await requireVolunteer(req, afterResetRes, () => {
        allowedAfter = true;
    });

    assert.equal(allowedAfter, false);
    assert.equal(req.session, null);
    assert.equal(afterResetRes.cookieCleared, true);
    assert.equal(afterResetRes.redirectUrl, "/login");

});


// TEST 18 - Login after password reset
test("Old password is rejected and new password works after reset", async (t) => {

    t.mock.method(
        models.StaffUser,
        "findOne",
        async () => null
    );

    t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async () => createVolunteerAccount(
            "active",
            newPasswordHash
        )
    );


    // Attempt login with old password
    const oldReq = createRequest({
        email: "volunteer@example.com",
        password
    });

    const oldRes = createResponse();

    await authController.login(oldReq, oldRes);

    assert.equal(
        oldRes.redirectUrl,
        "/login?error=invalid"
    );

    assert.equal(oldReq.session.userId, undefined);


    // Attempt login with new password
    const newReq = createRequest({
        email: "volunteer@example.com",
        password: newPassword
    });

    const newRes = createResponse();

    await authController.login(newReq, newRes);

    assert.equal(newRes.redirectUrl, "/volunteer");
    assert.equal(newReq.session.role, "volunteer");

    assert.equal(
        newReq.session.passwordFingerprint,
        newPasswordFingerprint
    );

    assert.notEqual(
        newReq.session.passwordFingerprint,
        passwordFingerprint
    );


    // Verify new session can access protected pages
    const protectedRes = createResponse();

    let allowed = false;

    await requireVolunteer(newReq, protectedRes, () => {
        allowed = true;
    });

    assert.equal(allowed, true);
    assert.equal(protectedRes.redirectUrl, null);

});


// TEST 19 - Staff session remains unaffected
test("Volunteer password reset does not invalidate staff sessions", async (t) => {

    t.mock.method(
        models.StaffUser,
        "findByPk",
        async () => staff
    );

    let volunteerAccount = createVolunteerAccount();

    const accountLookup = t.mock.method(
        models.VolunteerAccount,
        "findOne",
        async () => volunteerAccount
    );

    const req = createRequest({}, {
        userId: 1,
        passwordFingerprint, role: "staff",
        name: "Test Staff"
    });


    // Verify staff access before password reset
    const beforeResetRes = createResponse();

    let allowedBefore = false;

    await requireStaff(req, beforeResetRes, () => {
        allowedBefore = true;
    });

    assert.equal(allowedBefore, true);


    // Simulate resetting a volunteer password
    volunteerAccount = createVolunteerAccount(
        "active",
        newPasswordHash
    );


    // Verify staff session is still valid
    const afterResetRes = createResponse();

    let allowedAfter = false;

    await requireStaff(req, afterResetRes, () => {
        allowedAfter = true;
    });

    assert.equal(allowedAfter, true);
    assert.equal(req.session.role, "staff");
    assert.equal(req.session.userId, 1);
    assert.equal(afterResetRes.cookieCleared, false);
    assert.equal(afterResetRes.redirectUrl, null);

    assert.equal(accountLookup.mock.callCount(), 0);

});
