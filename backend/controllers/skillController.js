
const { Skill } = require("../models");

const { fn, col, where } = require("sequelize");


// VALIDATE SKILL NAME
function validateSkillName(body) {

    const { skill_name } = body || {};

    if (
        typeof skill_name !== "string" ||
        !skill_name.trim()
    ) {

        return {
            error: "Skill name is required."
        };

    }


    // Remove unnecessary spaces
    const skillName = skill_name
        .trim()
        .replace(/\s+/g, " ");


    // Validate name length
    if (skillName.length > 100) {

        return {
            error:
                "Skill name cannot exceed 100 characters."
        };

    }


    return {
        skillName
    };

}


// GET ALL SKILLS
exports.getAllSkills = async (req, res) => {

    try {

        const skills = await Skill.findAll({

            attributes: [
                "skill_id",
                "skill_name"
            ],

            order: [
                ["skill_name", "ASC"],
                ["skill_id", "ASC"]
            ]

        });


        return res.status(200).json({

            success: true,

            count: skills.length,

            data: skills

        });


    } catch (error) {

        console.error(
            "Get skills error:",
            error.name
        );

        return res.status(500).json({

            success: false,

            message: "Unable to retrieve skills."

        });

    }

};


// CREATE SKILL
exports.createSkill = async (req, res) => {

    try {

        // Validate submitted skill
        const validation =
            validateSkillName(req.body);


        if (validation.error) {

            return res.status(400).json({

                success: false,

                message: validation.error

            });

        }


        const { skillName } = validation;


        // Check for duplicate skill names
        // Ignore uppercase and lowercase differences
        const existingSkill = await Skill.findOne({

            where: where(

                fn("LOWER", col("skill_name")),

                skillName.toLowerCase()

            )

        });


        if (existingSkill) {

            return res.status(409).json({

                success: false,

                message:
                    "A skill with this name already exists."

            });

        }


        // Create skill
        const skill = await Skill.create({

            skill_name: skillName

        });


        return res.status(201).json({

            success: true,

            message: "Skill created successfully.",

            data: {

                skill_id: skill.skill_id,

                skill_name: skill.skill_name

            }

        });


    } catch (error) {

        // Handle database duplicate constraints
        if (
            error.name ===
            "SequelizeUniqueConstraintError"
        ) {

            return res.status(409).json({

                success: false,

                message:
                    "A skill with this name already exists."

            });

        }


        // Handle model validation errors
        if (
            error.name ===
            "SequelizeValidationError"
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Please enter a valid skill name."

            });

        }


        console.error(
            "Create skill error:",
            error.name
        );


        return res.status(500).json({

            success: false,

            message: "Unable to create skill."

        });

    }

};
