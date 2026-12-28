
const bcrypt = require("bcrypt");

const {
    StaffUser,
    VolunteerAccount,
    Volunteer
} = require("../models");

const {
    createPasswordFingerprint
} = require("../utils/passwordFingerprint");


// CREATE A SECURE SESSION
async function createSession(req, data) {

    // Prevent session fixation
    await new Promise((resolve, reject) => {

        req.session.regenerate(error => {

            if (error) {
                return reject(error);
            }

            resolve();

        });

    });


    // Store authenticated user information
    Object.assign(req.session, data);


    // Save session before redirecting
    await new Promise((resolve, reject) => {

        req.session.save(error => {

            if (error) {
                return reject(error);
            }

            resolve();

        });

    });

}


// LOGIN
exports.login = async (req, res) => {

    try {

        const {
            email,
            password
        } = req.body || {};


        // Validate submitted credentials
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password.trim()
        ) {

            return res.redirect("/login?error=missing");

        }


        const cleanEmail =
            email.trim().toLowerCase();


        if (cleanEmail.length > 150) {

            return res.redirect("/login?error=invalid");

        }


        // CHECK STAFF ACCOUNT
        const staff = await StaffUser.findOne({

            where: {
                email: cleanEmail
            }

        });


        if (staff) {

            const validPassword = await bcrypt.compare(
                password,
                staff.password_hash
            );


            if (!validPassword) {

                return res.redirect("/login?error=invalid");

            }


            await createSession(req, {

                userId: staff.user_id,

                role: "staff",

                name: staff.name,
                passwordFingerprint: createPasswordFingerprint(staff.password_hash)

            });


            return res.redirect("/");

        }


        // CHECK VOLUNTEER ACCOUNT
        const account = await VolunteerAccount.findOne({

            where: {
                email: cleanEmail
            },

            include: [
                {
                    model: Volunteer,
                    as: "volunteer"
                }
            ]

        });


        // Reject missing or inactive volunteers
        if (
            !account ||
            !account.volunteer ||
            account.volunteer.status !== "active"
        ) {

            return res.redirect("/login?error=invalid");

        }


        // Verify volunteer password
        const validPassword = await bcrypt.compare(
            password,
            account.password_hash
        );


        if (!validPassword) {

            return res.redirect("/login?error=invalid");

        }


        // Generate password fingerprint
        const passwordFingerprint =
            createPasswordFingerprint(
                account.password_hash
            );


        // Create volunteer session
        await createSession(req, {

            userId: account.account_id,

            volunteerId: account.volunteer_id,

            role: "volunteer",

            name:
                `${account.volunteer.first_name} ${account.volunteer.last_name}`,

            passwordFingerprint

        });


        return res.redirect("/volunteer");


    } catch (error) {

        console.error(
            "Login error:",
            error.name
        );


        return res.status(500).send(
            "Internal server error"
        );

    }

};


// LOGOUT
exports.logout = (req, res) => {

    req.session.destroy(error => {

        if (error) {

            console.error(
                "Logout error:",
                error.name
            );

            return res.status(500).send(
                "Internal server error"
            );

        }


        // Clear session cookie
        res.clearCookie("connect.sid", {

            path: "/"

        });


        return res.redirect("/login");

    });

};
