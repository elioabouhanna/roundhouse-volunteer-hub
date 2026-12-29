"use strict";
module.exports={
 async up(q,S){
  await q.createTable("event_reviews",{
   event_id:{type:S.INTEGER,primaryKey:true,references:{model:"events",key:"event_id"},onDelete:"CASCADE"},
   volunteer_id:{type:S.INTEGER,primaryKey:true,references:{model:"volunteers",key:"volunteer_id"},onDelete:"CASCADE"},
   rating:{type:S.TINYINT,allowNull:false},feedback:{type:S.TEXT,allowNull:false},
   sentiment:{type:S.STRING(12),allowNull:false},updated_at:{type:S.DATE,allowNull:false}
  },{engine:"InnoDB"});
 },
 async down(q){await q.dropTable("event_reviews");}
};
