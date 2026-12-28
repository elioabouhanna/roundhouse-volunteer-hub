"use strict";

const bcrypt = require("bcrypt");
const path = require("path");

require("dotenv").config({
    path: path.resolve(__dirname, "../.env")
});

module.exports = {

    async up(queryInterface, Sequelize) {

        const firstName =
            process.env.VOLUNTEER_FIRST_NAME?.trim();

        const lastName =
            process.env.VOLUNTEER_LAST_NAME?.trim();

        const email =
            process.env.VOLUNTEER_EMAIL?.trim().toLowerCase();

        const phone =
            process.env.VOLUNTEER_PHONE?.trim();

        const password =
            process.env.VOLUNTEER_PASSWORD;


        // Validate environment configuration
        if (
            !firstName ||
            !lastName ||
            !email ||
            !phone ||
            !password
        ) {
            throw new Error(
                "Missing volunteer account configuration in .env"
            );
        }


        // Validate volunteer name
        if (
            firstName.length > 100 ||
            lastName.length > 100
        ) {
            throw new Error(
                "Volunteer name exceeds the maximum length."
            );
        }


        // Validate email address
        if (
            email.length > 150 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            throw new Error(
                "Invalid volunteer email address."
            );
        }


        // Validate phone number
        const phoneDigits = phone.replace(/\D/g, "");

        if (
            phone.length > 30 ||
            !/^\+?[\d\s().-]+$/.test(phone) ||
            phoneDigits.length < 7 ||
            phoneDigits.length > 15
        ) {
            throw new Error(
                "Invalid volunteer phone number."
            );
        }


        // Validate password
        if (
            !password.trim() ||
            password.length < 12 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            throw new Error(
                "Volunteer password must contain at least 12 characters and must not exceed 72 bytes."
            );
        }


        // Hash password before storing it
        const passwordHash = await bcrypt.hash(
            password,
            10
        );


        // Create profile and account together
        await queryInterface.sequelize.transaction(
            async (transaction) => {

                const now = new Date();


                // Check for an existing staff account
                const staffAccounts =
                    await queryInterface.sequelize.query(
                        `
                        SELECT user_id
                        FROM staff_users
                        WHERE email = :email
                        LIMIT 1
                        `,
                        {
                            replacements: { email },
                            type: Sequelize.QueryTypes.SELECT,
                            transaction
                        }
                    );

                if (staffAccounts.length > 0) {
                    throw new Error(
                        "Email is already used by a staff account."
                    );
                }


                // Check for an existing volunteer
                const existingVolunteers =
                    await queryInterface.sequelize.query(
                        `
                        SELECT volunteer_id
                        FROM volunteers
                        WHERE email = :email
                        LIMIT 1
                        `,
                        {
                            replacements: { email },
                            type: Sequelize.QueryTypes.SELECT,
                            transaction
                        }
                    );

                if (existingVolunteers.length > 0) {
                    throw new Error(
                        "A volunteer with this email already exists."
                    );
                }


                // Create volunteer profile
                await queryInterface.bulkInsert(
                    "volunteers",
                    [
                        {
                            first_name: firstName,
                            last_name: lastName,
                            email: email,
                            phone: phone,
                            status: "active",
                            created_at: now,
                            updated_at: now
                        }
                    ],
                    { transaction }
                );


                // Retrieve the newly created volunteer ID
                const volunteers =
                    await queryInterface.sequelize.query(
                        `
                        SELECT volunteer_id
                        FROM volunteers
                        WHERE email = :email
                        LIMIT 1
                        `,
                        {
                            replacements: { email },
                            type: Sequelize.QueryTypes.SELECT,
                            transaction
                        }
                    );

                if (volunteers.length !== 1) {
                    throw new Error(
                        "Unable to retrieve the created volunteer."
                    );
                }


                // Create linked volunteer login account
                await queryInterface.bulkInsert(
                    "volunteer_accounts",
                    [
                        {
                            volunteer_id:
                                volunteers[0].volunteer_id,

                            email: email,

                            password_hash: passwordHash,

                            created_at: now,

                            updated_at: now
                        }
                    ],
                    { transaction }
                );

            }
        );

    },


    async down() {

        // Prevent accidental deletion of participation history
        throw new Error(
            "Automatic volunteer seed removal is disabled to protect existing volunteer records."
        );

    }

};