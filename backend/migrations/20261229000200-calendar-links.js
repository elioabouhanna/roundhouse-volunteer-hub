"use strict";
module.exports={
 async up(q,S){
  await q.createTable("calendar_links",{
   volunteer_id:{type:S.INTEGER,primaryKey:true,references:{model:"volunteers",key:"volunteer_id"},onDelete:"CASCADE"},
   credential:{type:S.TEXT,allowNull:false},calendar_id:{type:S.STRING,allowNull:false},
   entries:{type:S.TEXT("long"),allowNull:false},checked:{type:S.DATE},problem:{type:S.STRING}
  },{engine:"InnoDB"});
 },
 async down(q){await q.dropTable("calendar_links");}
};
