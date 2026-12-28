
const {
    Volunteer,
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


// VALIDATE SKILL IDS
function validateSkillIds(skillIds) {

    if (!Array.isArray(skillIds)) {

        return "Skill IDs must be provided as an array.";

    }

    const invalidId = skillIds.some(id =>

        !Number.isInteger(id) ||
        id <= 0 ||
        id > 2147483647

    );

    if (invalidId) {

        return "All skill IDs must be valid positive integers.";

    }

    const uniqueIds = new Set(skillIds);

    if (uniqueIds.size !== skillIds.length) {

        return "Duplicate skill IDs are not allowed.";

    }

    return null;

}


// FORMAT SKILL RESPONSE
function formatSkill(skill) {

    return {
        skill_id: skill.skill_id,
        skill_name: skill.skill_name
    };

}


// GET VOLUNTEER SKILLS
exports.getVolunteerSkills = async (req, res) => {

    try {

        // Validate volunteer ID
        if (!isValidId(req.params.id)) {

            return res.status(400).json({
                success: false,
                message: "Invalid volunteer ID."
            });

        }

        const volunteerId = Number(req.params.id);


        // Find volunteer
        const volunteer = await Volunteer.findByPk(
            volunteerId
        );

        if (!volunteer) {

            return res.status(404).json({
                success: false,
                message: "Volunteer not found."
            });

        }


        // Retrieve assigned skills
        const skills = await volunteer.getSkills({

            attributes: [
                "skill_id",
                "skill_name"
            ],

            joinTableAttributes: [],

            order: [
                ["skill_name", "ASC"],
                ["skill_id", "ASC"]
            ]

        });


        return res.status(200).json({

            success: true,

            volunteer_id: volunteerId,

            count: skills.length,

            data: skills.map(formatSkill)

        });


    } catch (error) {

        console.error(
            "Get volunteer skills error:",
            error.name
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to retrieve volunteer skills."

        });

    }

};


// UPDATE VOLUNTEER SKILLS
exports.updateVolunteerSkills = async (req, res) => {

    try {

        // Validate volunteer ID
        if (!isValidId(req.params.id)) {

            return res.status(400).json({
                success: false,
                message: "Invalid volunteer ID."
            });

        }

        const volunteerId = Number(req.params.id);

        const { skill_ids } = req.body || {};


        // Validate submitted skill IDs
        const validationError =
            validateSkillIds(skill_ids);

        if (validationError) {

            return res.status(400).json({
                success: false,
                message: validationError
            });

        }


        // Update skills inside a transaction
        const result = await Volunteer.sequelize.transaction(

            async transaction => {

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


                let selectedSkills = [];


                // Retrieve selected skills
                if (skill_ids.length > 0) {

                    selectedSkills = await Skill.findAll({

                        where: {
                            skill_id: {
                                [Op.in]: skill_ids
                            }
                        },

                        attributes: [
                            "skill_id",
                            "skill_name"
                        ],

                        order: [
                            ["skill_name", "ASC"],
                            ["skill_id", "ASC"]
                        ],

                        transaction

                    });

                }


                // Ensure every submitted skill exists
                if (
                    selectedSkills.length !==
                    skill_ids.length
                ) {

                    return {
                        status: 400,
                        success: false,
                        message:
                            "One or more selected skills do not exist."
                    };

                }


                // Synchronize volunteer skills
                // Adds new skills and removes unselected ones
                await volunteer.setSkills(

                    selectedSkills,

                    {
                        transaction
                    }

                );


                return {

                    status: 200,

                    success: true,

                    message:
                        "Volunteer skills updated successfully.",

                    volunteer_id: volunteerId,

                    count: selectedSkills.length,

                    data: selectedSkills.map(formatSkill)

                };

            }

        );


        const { status, ...response } = result;

        return res.status(status).json(response);


    } catch (error) {

        if (
            error.name ===
            "SequelizeUniqueConstraintError"
        ) {

            return res.status(409).json({

                success: false,

                message:
                    "A duplicate skill assignment was detected."

            });

        }

        if (
            error.name ===
            "SequelizeForeignKeyConstraintError"
        ) {

            return res.status(409).json({

                success: false,

                message:
                    "The volunteer or selected skills are no longer available."

            });

        }


        console.error(
            "Update volunteer skills error:",
            error.name
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to update volunteer skills."

        });

    }

};
