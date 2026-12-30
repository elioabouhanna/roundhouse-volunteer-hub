"use strict";
module.exports={
    async up(q,S){
        const columns=await q.describeTable("announcements");
        if(!columns.pinned)await q.addColumn("announcements","pinned",{type:S.BOOLEAN,allowNull:false,defaultValue:false});
    },
    async down(q){await q.removeColumn("announcements","pinned");}
};
