
const {
    StaffUser,
    VolunteerAccount,
    Volunteer
} = require("../models");

const {
    createPasswordFingerprint
} = require("../utils/passwordFingerprint");


// DESTROY INVALID SESSION
function invalidateSession(req, res) {

    return req.session.destroy(error => {

        if (error) {

            console.error(
                "Session destruction error:",
                error.name
            );

        }

        res.clearCookie("connect.sid", {

            path: "/"

        });

        return res.redirect("/login");

    });

}


// REQUIRE AUTHENTICATION
async function requireAuth(req, res, next) {

    try {

        // Check session existence
        if (
            !req.session ||
            !req.session.userId
        ) {

            return res.redirect("/login");

        }


        // Prevent caching protected pages
        res.set("Cache-Control", "no-store");


        // VALIDATE STAFF SESSION
        if (req.session.role === "staff") {

            const staff = await StaffUser.findByPk(
                req.session.userId
            );


            // Reject deleted staff accounts
            if (!staff || req.session.passwordFingerprint !== createPasswordFingerprint(staff.password_hash)) {

                return invalidateSession(req, res);

            }


            return next();

        }


        // VALIDATE VOLUNTEER SESSION
        if (req.session.role === "volunteer") {

            // Check required session information
            if (
                !req.session.volunteerId ||
                !req.session.passwordFingerprint
            ) {

                return invalidateSession(req, res);

            }


            // Retrieve current volunteer account
            const account =
                await VolunteerAccount.findOne({

                    where: {

                        account_id: req.session.userId,

                        volunteer_id:
                            req.session.volunteerId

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

                return invalidateSession(req, res);

            }


            // Generate current password fingerprint
            const currentFingerprint =
                createPasswordFingerprint(
                    account.password_hash
                );


            // Check whether the password has changed
            if (
                req.session.passwordFingerprint !==
                currentFingerprint
            ) {

                return invalidateSession(req, res);

            }


            return next();

        }


        // Reject invalid session roles
        return invalidateSession(req, res);


    } catch (error) {

        console.error(
            "Authentication middleware error:",
            error.name
        );


        return res.status(500).send(
            "Internal server error"
        );

    }

}


// REQUIRE STAFF ROLE
function requireStaff(req, res, next) {

    return requireAuth(req, res, () => {

        if (req.session.role !== "staff") {

            return res.status(403).send(
                "Access denied."
            );

        }

        return next();

    });

}


// REQUIRE VOLUNTEER ROLE
function requireVolunteer(req, res, next) {

    return requireAuth(req, res, () => {

        if (req.session.role !== "volunteer") {

            return res.status(403).send(
                "Access denied."
            );

        }

        return next();

    });

}


module.exports = {

    requireAuth,

    requireStaff,

    requireVolunteer

};
