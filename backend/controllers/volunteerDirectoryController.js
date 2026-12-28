"use strict";

const {
    Op,
    fn,
    col,
    where
} = require("sequelize");

const {
    Volunteer,
    VolunteerAccount,
    VolunteerSkill,
    Skill
} = require("../models");


// ======================================================
// CONFIGURATION
// ======================================================

const ALLOWED_PAGE_SIZES = [10, 25, 50];

const ALLOWED_STATUSES = [
    "active",
    "inactive"
];

const ALLOWED_ACCOUNT_FILTERS = [
    "with_account",
    "without_account"
];

const ALLOWED_SORT_OPTIONS = [
    "name_asc",
    "name_desc",
    "newest",
    "oldest"
];


// ======================================================
// VALIDATE POSITIVE INTEGER
// ======================================================

function isPositiveInteger(value) {

    return (
        typeof value === "string" &&
        /^[1-9]\d*$/.test(value) &&
        Number.isSafeInteger(Number(value))
    );

}


// ======================================================
// VALIDATE QUERY PARAMETERS
// ======================================================

function validateQuery(query) {

    const allowedParameters = [
        "search",
        "status",
        "skill_id",
        "account",
        "sort",
        "page",
        "limit"
    ];


    for (const key of Object.keys(query)) {

        if (!allowedParameters.includes(key)) {

            return {
                error: "Unknown filter parameter."
            };

        }


        if (typeof query[key] !== "string") {

            return {
                error: "Invalid filter value."
            };

        }

    }


    const search =
        (query.search || "").trim();

    const status =
        (query.status || "").trim();

    const account =
        (query.account || "").trim();

    const skillId =
        (query.skill_id || "").trim();

    const sort =
        query.sort || "name_asc";

    const page =
        query.page || "1";

    const limit =
        query.limit || "10";


    // Validate search text

    if (search.length > 250) {

        return {
            error: "Search cannot exceed 250 characters."
        };

    }


    // Validate volunteer status

    if (
        status &&
        !ALLOWED_STATUSES.includes(status)
    ) {

        return {
            error: "Invalid volunteer status."
        };

    }


    // Validate account filter

    if (
        account &&
        !ALLOWED_ACCOUNT_FILTERS.includes(account)
    ) {

        return {
            error: "Invalid account filter."
        };

    }


    // Validate skill ID

    if (
        skillId &&
        !isPositiveInteger(skillId)
    ) {

        return {
            error: "Invalid skill ID."
        };

    }


    // Validate sorting option

    if (!ALLOWED_SORT_OPTIONS.includes(sort)) {

        return {
            error: "Invalid sorting option."
        };

    }


    // Validate page number

    if (
        !isPositiveInteger(page) ||
        Number(page) > 1000000
    ) {

        return {
            error: "Invalid page number."
        };

    }


    // Validate page size

    if (
        !isPositiveInteger(limit) ||
        !ALLOWED_PAGE_SIZES.includes(Number(limit))
    ) {

        return {
            error: "Page size must be 10, 25 or 50."
        };

    }


    return {

        data: {

            search,

            status,

            account,

            skillId: skillId
                ? Number(skillId)
                : null,

            sort,

            page: Number(page),

            limit: Number(limit)

        }

    };

}


// ======================================================
// SORTING OPTIONS
// ======================================================

function getSortOrder(sort) {

    switch (sort) {

        case "name_desc":

            return [

                ["last_name", "DESC"],

                ["first_name", "DESC"],

                ["volunteer_id", "DESC"]

            ];


        case "newest":

            return [

                ["created_at", "DESC"],

                ["volunteer_id", "DESC"]

            ];


        case "oldest":

            return [

                ["created_at", "ASC"],

                ["volunteer_id", "ASC"]

            ];


        default:

            return [

                ["last_name", "ASC"],

                ["first_name", "ASC"],

                ["volunteer_id", "ASC"]

            ];

    }

}


// ======================================================
// BUILD SEARCH CONDITIONS
// ======================================================

function buildSearchConditions(search) {

    const normalizedSearch =
        search.toLowerCase();


    const fullName = fn(

        "CONCAT",

        col("Volunteer.first_name"),

        " ",

        col("Volunteer.last_name")

    );


    const reversedName = fn(

        "CONCAT",

        col("Volunteer.last_name"),

        " ",

        col("Volunteer.first_name")

    );


    function contains(expression) {

        return where(

            fn(

                "LOCATE",

                normalizedSearch,

                fn("LOWER", expression)

            ),

            {

                [Op.gt]: 0

            }

        );

    }


    return {

        [Op.or]: [

            contains(
                col("Volunteer.first_name")
            ),

            contains(
                col("Volunteer.last_name")
            ),

            contains(fullName),

            contains(reversedName),

            contains(
                col("Volunteer.email")
            ),

            contains(
                col("Volunteer.phone")
            )

        ]

    };

}


// ======================================================
// FORMAT VOLUNTEER RESPONSE
// ======================================================

function formatVolunteer(volunteer) {

    return {

        volunteer_id:
            volunteer.volunteer_id,

        first_name:
            volunteer.first_name,

        last_name:
            volunteer.last_name,

        email:
            volunteer.email,

        phone:
            volunteer.phone,

        status:
            volunteer.status,

        has_account:
            Boolean(volunteer.account),

        created_at:
            volunteer.created_at,

        skills: (volunteer.skills || [])

            .map(skill => ({

                skill_id:
                    skill.skill_id,

                skill_name:
                    skill.skill_name

            }))

            .sort((a, b) =>
                a.skill_name.localeCompare(
                    b.skill_name
                )
            )

    };

}


// ======================================================
// EMPTY DIRECTORY RESPONSE
// ======================================================

function emptyResponse(res, limit) {

    return res.status(200).json({

        success: true,

        count: 0,

        data: [],

        pagination: {

            current_page: 1,

            page_size: limit,

            total_records: 0,

            total_pages: 0,

            has_previous: false,

            has_next: false

        }

    });

}


// ======================================================
// GET VOLUNTEER DIRECTORY
// ======================================================

exports.getVolunteerDirectory = async (req, res) => {

    try {

        res.set("Cache-Control", "no-store");


        // ----------------------------------------------
        // Validate request parameters
        // ----------------------------------------------

        const validation =
            validateQuery(req.query);


        if (validation.error) {

            return res.status(400).json({

                success: false,

                message: validation.error

            });

        }


        const {

            search,

            status,

            account,

            skillId,

            sort,

            page,

            limit

        } = validation.data;


        // ----------------------------------------------
        // Build filter conditions
        // ----------------------------------------------

        const conditions = [];


        // Search filter

        if (search) {

            conditions.push(
                buildSearchConditions(search)
            );

        }


        // Status filter

        if (status) {

            conditions.push({
                status
            });

        }


        // Account availability filter

        if (account === "with_account") {

            conditions.push({

                "$account.account_id$": {

                    [Op.ne]: null

                }

            });

        }


        if (account === "without_account") {

            conditions.push({

                "$account.account_id$": {

                    [Op.is]: null

                }

            });

        }


        // ----------------------------------------------
        // Skill filter
        // ----------------------------------------------

        if (skillId !== null) {

            const skill = await Skill.findByPk(

                skillId,

                {

                    attributes: ["skill_id"]

                }

            );


            if (!skill) {

                return res.status(400).json({

                    success: false,

                    message:
                        "The selected skill does not exist."

                });

            }


            const matchingVolunteers =
                await VolunteerSkill.findAll({

                    attributes: ["volunteer_id"],

                    where: {

                        skill_id: skillId

                    },

                    raw: true

                });


            const volunteerIds =
                matchingVolunteers.map(
                    item => item.volunteer_id
                );


            if (volunteerIds.length === 0) {

                return emptyResponse(
                    res,
                    limit
                );

            }


            conditions.push({

                volunteer_id: {

                    [Op.in]: volunteerIds

                }

            });

        }


        // ----------------------------------------------
        // Final query conditions
        // ----------------------------------------------

        const whereConditions =
            conditions.length > 0

                ? { [Op.and]: conditions }

                : {};


        const accountInclude = {

            model: VolunteerAccount,

            as: "account",

            attributes: [],

            required: false

        };


        // ----------------------------------------------
        // Count matching volunteers
        // ----------------------------------------------

        const totalRecords =
            await Volunteer.count({

                where: whereConditions,

                include: [accountInclude],

                distinct: true,

                col: "volunteer_id"

            });


        if (totalRecords === 0) {

            return emptyResponse(
                res,
                limit
            );

        }


        // ----------------------------------------------
        // Calculate pagination
        // ----------------------------------------------

        const totalPages =
            Math.ceil(totalRecords / limit);


        const currentPage =
            Math.min(page, totalPages);


        const offset =
            (currentPage - 1) * limit;


        const order =
            getSortOrder(sort);


        // ----------------------------------------------
        // Retrieve volunteer IDs for the requested page
        // ----------------------------------------------

        const pageVolunteers =
            await Volunteer.findAll({

                attributes: [
                    "volunteer_id"
                ],

                where: whereConditions,

                include: [accountInclude],

                order,

                limit,

                offset,

                subQuery: false,

                raw: true

            });


        const pageIds = pageVolunteers.map(
            volunteer => volunteer.volunteer_id
        );


        // ----------------------------------------------
        // Retrieve complete volunteer information
        // ----------------------------------------------

        const volunteers =
            await Volunteer.findAll({

                attributes: [

                    "volunteer_id",

                    "first_name",

                    "last_name",

                    "email",

                    "phone",

                    "status",

                    "created_at"

                ],

                where: {

                    volunteer_id: {

                        [Op.in]: pageIds

                    }

                },

                include: [

                    {

                        model: VolunteerAccount,

                        as: "account",

                        attributes: [
                            "account_id"
                        ],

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

                order

            });


        // ----------------------------------------------
        // Format response
        // ----------------------------------------------

        const data = volunteers.map(
            formatVolunteer
        );


        return res.status(200).json({

            success: true,

            count: data.length,

            data,

            pagination: {

                current_page: currentPage,

                page_size: limit,

                total_records: totalRecords,

                total_pages: totalPages,

                has_previous: currentPage > 1,

                has_next: currentPage < totalPages

            }

        });


    } catch (error) {

        console.error(
            "Volunteer directory error:",
            error.name,
            error.message
        );


        return res.status(500).json({

            success: false,

            message:
                "Unable to retrieve the volunteer directory."

        });

    }

};