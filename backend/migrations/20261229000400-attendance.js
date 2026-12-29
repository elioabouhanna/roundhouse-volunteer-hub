"use strict";
module.exports={
 up:q=>q.sequelize.query("ALTER TABLE shift_assignments ADD COLUMN arrival_ms BIGINT NULL, ADD COLUMN departure_ms BIGINT NULL"),
 down:q=>q.sequelize.query("ALTER TABLE shift_assignments DROP COLUMN departure_ms, DROP COLUMN arrival_ms")
};
