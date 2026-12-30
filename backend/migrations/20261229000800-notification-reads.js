"use strict";
module.exports={
 async up(q,S){
  await q.createTable("notification_reads",{
   audience:{type:S.STRING(12),primaryKey:true},
   account_id:{type:S.INTEGER,primaryKey:true},
   item_key:{type:S.STRING(64),primaryKey:true},
   read_at:{type:S.DATE,allowNull:false}
  },{engine:"InnoDB"});
 },
 async down(q){await q.dropTable("notification_reads");}
};
