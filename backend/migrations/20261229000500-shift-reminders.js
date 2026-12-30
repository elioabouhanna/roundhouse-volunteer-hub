"use strict";
module.exports={
 async up(q,S){
  await q.createTable("shift_reminders",{
   assignment_id:{type:S.INTEGER,primaryKey:true,references:{model:"shift_assignments",key:"assignment_id"},onDelete:"CASCADE"},
   start_ms:{type:S.BIGINT,primaryKey:true},
   channel:{type:S.STRING(4),primaryKey:true},
   outcome:{type:S.STRING(16),allowNull:false},
   attempted_at:{type:S.DATE,allowNull:false}
  },{engine:"InnoDB"});
 },
 async down(q){await q.dropTable("shift_reminders");}
};
