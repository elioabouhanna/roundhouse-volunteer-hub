
const { Skill, VolunteerSkill, ShiftSkill, sequelize } = require("../models");

const { fn, col, where, Op, literal } = require("sequelize");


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
                "skill_name",
                [literal("(SELECT COUNT(DISTINCT v.volunteer_id) FROM volunteer_skills v WHERE v.skill_id = `Skill`.`skill_id`)"), "volunteer_count"],
                [literal("(SELECT COUNT(*) FROM shift_skills s WHERE s.skill_id = `Skill`.`skill_id`)"), "shift_count"]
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

const fail = (res, code, message) => res.status(code).json({success:false, message});
const linked = "This skill is linked to volunteers or shifts. Remove those links before deleting it.";

async function changeSkill(req, res, remove) {
    const id = Number(req.params.id);
    if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(id))
        return fail(res,400,"Invalid skill ID.");
    const {skillName,error} = remove ? {} : validateSkillName(req.body);
    if (error) return fail(res,400,error);
    try {
        const result = await sequelize.transaction(async transaction => {
            // Lock the parent before checking both cascading foreign keys.
            const options = {transaction,lock:transaction.LOCK.UPDATE};
            const skill = await Skill.findByPk(id,options);
            if (!skill) return "missing";
            if (req.body?.original_name !== undefined && req.body.original_name !== skill.skill_name)
                return "stale";
            if (remove) {
                const query = {...options,where:{skill_id:id},attributes:["skill_id"]};
                if (await VolunteerSkill.findOne(query) || await ShiftSkill.findOne(query))
                    return "linked";
                await skill.destroy({transaction});
            } else {
                const duplicate = await Skill.findOne({transaction,where:{
                    skill_id:{[Op.ne]:id},
                    [Op.and]:where(fn("LOWER",col("skill_name")),skillName.toLowerCase())
                }});
                if (duplicate) return "duplicate";
                await skill.update({skill_name:skillName},{transaction});
            }
            return "ok";
        });
        if (result==="missing") return fail(res,404,"This skill no longer exists. Refresh the catalogue.");
        if (result==="linked") return fail(res,409,linked);
        if (result==="stale") return fail(res,409,"This skill was renamed. Refresh the catalogue.");
        if (result==="duplicate") return fail(res,409,"A skill with this name already exists.");
        return res.status(200).json({success:true,message:remove?"Skill deleted.":"Skill renamed."});
    } catch (err) {
        if (err.name==="SequelizeUniqueConstraintError") return fail(res,409,"A skill with this name already exists.");
        if (err.name==="SequelizeForeignKeyConstraintError") return fail(res,409,linked);
        return fail(res,500,"Unable to save this change. Please retry.");
    }
}
exports.renameSkill = (req,res) => changeSkill(req,res,false);
exports.deleteSkill = (req,res) => changeSkill(req,res,true);
