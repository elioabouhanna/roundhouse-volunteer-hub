
const bcrypt = require("bcrypt");

const {
    Volunteer,
    VolunteerAccount,
    StaffUser
} = require("../models");

const BCRYPT_ROUNDS = 12;


// VALIDATE VOLUNTEER ID
function isValidId(id) {

    const number = Number(id);

    return /^\d+$/.test(id) &&
        Number.isInteger(number) &&
        number > 0 &&
        number <= 2147483647;

}


// VALIDATE PASSWORD
function validatePassword(password) {

    if (
        typeof password !== "string" ||
        password.length < 12 ||
        !password.trim() ||
        Buffer.byteLength(password, "utf8") > 72
    ) {

        return "Password must contain at least 12 characters and cannot exceed 72 bytes.";

    }

    return null;

}


// CREATE VOLUNTEER ACCOUNT
exports.createAccount = async (req, res) => {

    try {

        // Validate volunteer ID
        if (!isValidId(req.params.id)) {

            return res.status(400).json({
                success: false,
                message: "Invalid volunteer ID."
            });

        }

        const volunteerId = Number(req.params.id);

        const { password } = req.body || {};


        // Validate password
        const passwordError = validatePassword(password);

        if (passwordError) {

            return res.status(400).json({
                success: false,
                message: passwordError
            });

        }


        // Create account inside a transaction
        const result = await Volunteer.sequelize.transaction(
            async (transaction) => {

                // Find and lock volunteer
                const volunteer = await Volunteer.findByPk(
                    volunteerId,
                    {
                        transaction,
                        lock: transaction.LOCK.UPDATE
                    }
                );


                // Check volunteer existence
                if (!volunteer) {

                    return {
                        status: 404,
                        success: false,
                        message: "Volunteer not found."
                    };

                }


                // Check volunteer status
                if (volunteer.status !== "active") {

                    return {
                        status: 409,
                        success: false,
                        message:
                            "Cannot create an account for an inactive volunteer."
                    };

                }


                // Check existing volunteer account
                const existingAccount =
                    await VolunteerAccount.findOne({

                        where: {
                            volunteer_id: volunteerId
                        },

                        transaction

                    });

                if (existingAccount) {

                    return {
                        status: 409,
                        success: false,
                        message:
                            "This volunteer already has a login account."
                    };

                }


                // Use registered volunteer email
                const email =
                    volunteer.email.trim().toLowerCase();


                // Check staff email conflict
                const existingStaff = await StaffUser.findOne({

                    where: { email },

                    transaction

                });

                if (existingStaff) {

                    return {
                        status: 409,
                        success: false,
                        message:
                            "This email is already used by a staff account."
                    };

                }


                // Check volunteer account email conflict
                const existingEmail =
                    await VolunteerAccount.findOne({

                        where: { email },

                        transaction

                    });

                if (existingEmail) {

                    return {
                        status: 409,
                        success: false,
                        message:
                            "This email is already used by another login account."
                    };

                }


                // Hash password
                const passwordHash = await bcrypt.hash(
                    password,
                    BCRYPT_ROUNDS
                );


                // Create account
                const account = await VolunteerAccount.create(
                    {
                        volunteer_id: volunteerId,
                        email,
                        password_hash: passwordHash
                    },
                    {
                        transaction
                    }
                );


                return {

                    status: 201,

                    success: true,

                    message:
                        "Volunteer account created successfully.",

                    data: {
                        account_id: account.account_id,
                        volunteer_id: account.volunteer_id,
                        email: account.email
                    }

                };

            }
        );


        const { status, ...response } = result;

        return res.status(status).json(response);


    } catch (error) {

        if (error.name === "SequelizeUniqueConstraintError") {

            return res.status(409).json({
                success: false,
                message:
                    "A login account already exists for this volunteer or email."
            });

        }

        console.error(
            "Create volunteer account error:",
            error.name
        );

        return res.status(500).json({
            success: false,
            message: "Unable to create volunteer account."
        });

    }

};


// RESET VOLUNTEER PASSWORD
exports.resetPassword = async (req, res) => {

    try {

        // Validate volunteer ID
        if (!isValidId(req.params.id)) {

            return res.status(400).json({
                success: false,
                message: "Invalid volunteer ID."
            });

        }

        const volunteerId = Number(req.params.id);

        const { password } = req.body || {};


        // Validate new password
        const passwordError = validatePassword(password);

        if (passwordError) {

            return res.status(400).json({
                success: false,
                message: passwordError
            });

        }


        // Reset password inside a transaction
        const result = await Volunteer.sequelize.transaction(
            async (transaction) => {

                // Find and lock volunteer
                const volunteer = await Volunteer.findByPk(
                    volunteerId,
                    {
                        transaction,
                        lock: transaction.LOCK.UPDATE
                    }
                );


                // Check volunteer existence
                if (!volunteer) {

                    return {
                        status: 404,
                        success: false,
                        message: "Volunteer not found."
                    };

                }


                // Find and lock login account
                const account = await VolunteerAccount.findOne({

                    where: {
                        volunteer_id: volunteerId
                    },

                    transaction,

                    lock: transaction.LOCK.UPDATE

                });


                // Check account existence
                if (!account) {

                    return {
                        status: 409,
                        success: false,
                        message:
                            "This volunteer does not have a login account."
                    };

                }


                // Prevent using the current password
                const isSamePassword = await bcrypt.compare(
                    password,
                    account.password_hash
                );

                if (isSamePassword) {

                    return {
                        status: 400,
                        success: false,
                        message:
                            "The new password must be different from the current password."
                    };

                }


                // Hash new password
                const passwordHash = await bcrypt.hash(
                    password,
                    BCRYPT_ROUNDS
                );


                // Replace previous password hash
                await account.update(
                    {
                        password_hash: passwordHash
                    },
                    {
                        transaction
                    }
                );


                return {

                    status: 200,

                    success: true,

                    message:
                        "Volunteer password reset successfully.",

                    data: {
                        account_id: account.account_id,
                        volunteer_id: account.volunteer_id,
                        email: account.email
                    }

                };

            }
        );


        const { status, ...response } = result;

        return res.status(status).json(response);


    } catch (error) {

        console.error(
            "Reset volunteer password error:",
            error.name
        );

        return res.status(500).json({
            success: false,
            message: "Unable to reset volunteer password."
        });

    }

};
