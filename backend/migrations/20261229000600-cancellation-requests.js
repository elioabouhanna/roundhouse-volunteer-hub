"use strict";
module.exports={
 async up(q,S){
  await q.createTable("cancellation_requests",{
   assignment_id:{type:S.INTEGER,primaryKey:true},
   shift_id:{type:S.INTEGER,allowNull:false},event_id:{type:S.INTEGER,allowNull:false},
   volunteer_id:{type:S.INTEGER,allowNull:false,references:{model:"volunteers",key:"volunteer_id"},onDelete:"CASCADE"},
   title:{type:S.STRING(150),allowNull:false},event_date:{type:S.DATEONLY,allowNull:false},
   start_time:{type:S.TIME,allowNull:false},end_time:{type:S.TIME,allowNull:false},
   reason:{type:S.STRING(500),allowNull:false},status:{type:S.STRING(12),allowNull:false},
   requested_at:{type:S.DATE,allowNull:false},decided_at:S.DATE,staff_id:S.INTEGER
  },{engine:"InnoDB"});
 },
 async down(q){await q.dropTable("cancellation_requests");}
};
