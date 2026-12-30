"use strict";
module.exports={
 up:q=>q.sequelize.query("ALTER TABLE shift_assignments ADD COLUMN absent_by INT NULL, ADD COLUMN absent_at DATETIME NULL"),
 down:q=>q.sequelize.query("ALTER TABLE shift_assignments DROP COLUMN absent_by, DROP COLUMN absent_at")
};
