
"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        // Check for missing contact information
        const [invalidVolunteers] =
            await queryInterface.sequelize.query(`

                SELECT volunteer_id
                FROM volunteers
                WHERE email IS NULL
                   OR TRIM(email) = ''
                   OR phone IS NULL
                   OR TRIM(phone) = ''
                LIMIT 1

            `);

        if (invalidVolunteers.length > 0) {

            throw new Error(
                "All volunteers must have an email and phone number."
            );

        }

        // Make both contact fields mandatory
        await queryInterface.sequelize.query(`

            ALTER TABLE volunteers
            MODIFY COLUMN email VARCHAR(150) NOT NULL,
            MODIFY COLUMN phone VARCHAR(30) NOT NULL

        `);

    },


    async down(queryInterface, Sequelize) {

        // Restore the previous database structure
        await queryInterface.sequelize.query(`

            ALTER TABLE volunteers
            MODIFY COLUMN email VARCHAR(150) NULL,
            MODIFY COLUMN phone VARCHAR(30) NULL

        `);

    }

};
