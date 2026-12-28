
const {
    Volunteer,
    VolunteerAccount,
    StaffUser,
    Skill
} = require("../models");

const { Op } = require("sequelize");


// VALIDATE VOLUNTEER ID
function isValidId(id) {

    const number = Number(id);

    return /^\d+$/.test(id) &&
        Number.isInteger(number) &&
        number > 0 &&
        number <= 2147483647;

}


// VALIDATE AND CLEAN VOLUNTEER DATA
function validateVolunteer(body) {

    const {
        first_name,
        last_name,
        email,
        phone
    } = body || {};

    if (
        typeof first_name !== "string" ||
        typeof last_name !== "string" ||
        typeof email !== "string" ||
        typeof phone !== "string" ||
        !first_name.trim() ||
        !last_name.trim() ||
        !email.trim() ||
        !phone.trim()
    ) {
        return {
            error: "All fields are required."
        };
    }

    const data = {
        first_name: first_name.trim(),
        last_name: last_name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim()
    };

    if (
        data.first_name.length > 100 ||
        data.last_name.length > 100
    ) {
        return {
            error: "Names cannot exceed 100 characters."
        };
    }

    if (
        data.email.length > 150 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
    ) {
        return {
            error: "Please enter a valid email address."
        };
    }

    const phoneDigits = data.phone.replace(/\D/g, "");

    if (
        data.phone.length > 30 ||
        !/^\+?[0-9\s().-]+$/.test(data.phone) ||
        phoneDigits.length < 7 ||
        phoneDigits.length > 15
    ) {
        return {
            error:
                "Please enter a valid phone number containing 7 to 15 digits."
        };
    }

    return { data };

}


// FORMAT VOLUNTEER RESPONSE
function formatVolunteer(volunteer, hasAccount) {

    const data = {
        volunteer_id: volunteer.volunteer_id,
        first_name: volunteer.first_name,
        last_name: volunteer.last_name,
        email: volunteer.email,
        phone: volunteer.phone,
        status: volunteer.status,
        has_account: hasAccount
    };

    // Include skills when they have been loaded
    if (Array.isArray(volunteer.skills)) {

        data.skills = volunteer.skills.map(skill => ({
            skill_id: skill.skill_id,
            skill_name: skill.skill_name
        })).sort((a, b) =>
            a.skill_name.localeCompare(b.skill_name)
        );

    }

    return data;

}


// HANDLE DATABASE ERRORS
function handleDatabaseError(error, res, operation) {

    if (error.name === "SequelizeUniqueConstraintError") {

        return res.status(409).json({
            success: false,
            message: "This email is already in use."
        });

    }

    if (error.name === "SequelizeValidationError") {

        return res.status(400).json({
            success: false,
            message: "Please verify the volunteer information."
        });

    }

    console.error(`${operation} error:`, error.name);

    return res.status(500).json({
        success: false,
        message: `Unable to ${operation.toLowerCase()}.`
    });

}


// GET ALL VOLUNTEERS
exports.getAllVolunteers = async (req, res) => {

    try {

        const volunteers = await Volunteer.findAll({

            attributes: [
                "volunteer_id",
                "first_name",
                "last_name",
                "email",
                "phone",
                "status"
            ],

            include: [
                {
                    model: VolunteerAccount,
                    as: "account",
                    attributes: ["account_id"],
                    required: false
                },
                {
                    model: Skill,
                    as: "skills",
                    attributes: [
                        "skill_id",
                        "skill_name"
                    ],
                    through: {
                        attributes: []
                    },
                    required: false
                }
            ],

            order: [
                ["last_name", "ASC"],
                ["first_name", "ASC"],
                ["volunteer_id", "ASC"]
            ]

        });

        const data = volunteers.map(volunteer =>
            formatVolunteer(
                volunteer,
                Boolean(volunteer.account)
            )
        );

        return res.status(200).json({
            success: true,
            count: data.length,
            data
        });

    } catch (error) {

        return handleDatabaseError(
            error,
            res,
            "Retrieve volunteers"
        );

    }

};


// CREATE VOLUNTEER
exports.createVolunteer = async (req, res) => {

    try {

        const validation = validateVolunteer(req.body);

        if (validation.error) {

            return res.status(400).json({
                success: false,
                message: validation.error
            });

        }

        const data = validation.data;

        const existingVolunteer = await Volunteer.findOne({
            where: {
                email: data.email
            }
        });

        if (existingVolunteer) {

            return res.status(409).json({
                success: false,
                message:
                    "A volunteer with this email already exists."
            });

        }

        const volunteer = await Volunteer.create({
            ...data,
            status: "active"
        });

        return res.status(201).json({
            success: true,
            message: "Volunteer created successfully.",
            data: {
                ...formatVolunteer(volunteer, false),
                skills: []
            }
        });

    } catch (error) {

        return handleDatabaseError(
            error,
            res,
            "Create volunteer"
        );

    }

};


// UPDATE VOLUNTEER
exports.updateVolunteer = async (req, res) => {

    try {

        if (!isValidId(req.params.id)) {

            return res.status(400).json({
                success: false,
                message: "Invalid volunteer ID."
            });

        }

        const volunteerId = Number(req.params.id);

        const validation = validateVolunteer(req.body);

        if (validation.error) {

            return res.status(400).json({
                success: false,
                message: validation.error
            });

        }

        const data = validation.data;

        const result = await Volunteer.sequelize.transaction(
            async transaction => {

                const volunteer = await Volunteer.findByPk(
                    volunteerId,
                    {
                        transaction,
                        lock: transaction.LOCK.UPDATE
                    }
                );

                if (!volunteer) {

                    return {
                        status: 404,
                        success: false,
                        message: "Volunteer not found."
                    };

                }

                // Check duplicate volunteer email
                const duplicateVolunteer =
                    await Volunteer.findOne({

                        where: {
                            email: data.email,
                            volunteer_id: {
                                [Op.ne]: volunteerId
                            }
                        },

                        transaction

                    });

                if (duplicateVolunteer) {

                    return {
                        status: 409,
                        success: false,
                        message:
                            "Another volunteer already uses this email."
                    };

                }

                // Find existing account
                const account = await VolunteerAccount.findOne({

                    where: {
                        volunteer_id: volunteerId
                    },

                    attributes: [
                        "account_id",
                        "volunteer_id",
                        "email"
                    ],

                    transaction,
                    lock: transaction.LOCK.UPDATE

                });

                // Check login email conflicts
                if (account && account.email !== data.email) {

                    const staffAccount = await StaffUser.findOne({

                        where: {
                            email: data.email
                        },

                        transaction

                    });

                    if (staffAccount) {

                        return {
                            status: 409,
                            success: false,
                            message:
                                "This email is already used by a staff account."
                        };

                    }

                    const duplicateAccount =
                        await VolunteerAccount.findOne({

                            where: {
                                email: data.email,
                                account_id: {
                                    [Op.ne]: account.account_id
                                }
                            },

                            transaction

                        });

                    if (duplicateAccount) {

                        return {
                            status: 409,
                            success: false,
                            message:
                                "This email is already used by another login account."
                        };

                    }

                }

                // Update volunteer profile
                await volunteer.update(data, {
                    transaction
                });

                // Synchronize login email
                if (account && account.email !== data.email) {

                    await account.update(
                        {
                            email: data.email
                        },
                        {
                            transaction
                        }
                    );

                }

                return {
                    status: 200,
                    success: true,
                    message:
                        "Volunteer information updated successfully.",
                    data: formatVolunteer(
                        volunteer,
                        Boolean(account)
                    )
                };

            }
        );

        const { status, ...response } = result;

        return res.status(status).json(response);

    } catch (error) {

        return handleDatabaseError(
            error,
            res,
            "Update volunteer"
        );

    }

};


// ACTIVATE OR DEACTIVATE VOLUNTEER
exports.updateVolunteerStatus = async (req, res) => {

    try {

        if (!isValidId(req.params.id)) {

            return res.status(400).json({
                success: false,
                message: "Invalid volunteer ID."
            });

        }

        const volunteerId = Number(req.params.id);

        const { status } = req.body || {};

        if (!["active", "inactive"].includes(status)) {

            return res.status(400).json({
                success: false,
                message:
                    "Status must be either active or inactive."
            });

        }

        const result = await Volunteer.sequelize.transaction(
            async transaction => {

                const volunteer = await Volunteer.findByPk(
                    volunteerId,
                    {
                        transaction,
                        lock: transaction.LOCK.UPDATE
                    }
                );

                if (!volunteer) {

                    return {
                        status: 404,
                        success: false,
                        message: "Volunteer not found."
                    };

                }

                const account = await VolunteerAccount.findOne({

                    where: {
                        volunteer_id: volunteerId
                    },

                    attributes: ["account_id"],

                    transaction

                });

                if (volunteer.status === status) {

                    return {
                        status: 200,
                        success: true,
                        message:
                            `Volunteer is already ${status}.`,
                        data: formatVolunteer(
                            volunteer,
                            Boolean(account)
                        )
                    };

                }

                await volunteer.update(
                    { status },
                    { transaction }
                );

                return {
                    status: 200,
                    success: true,

                    message: status === "active"
                        ? "Volunteer activated successfully."
                        : "Volunteer deactivated successfully.",

                    data: formatVolunteer(
                        volunteer,
                        Boolean(account)
                    )
                };

            }
        );

        const {
            status: statusCode,
            ...response
        } = result;

        return res.status(statusCode).json(response);

    } catch (error) {

        return handleDatabaseError(
            error,
            res,
            "Update volunteer status"
        );

    }

};
