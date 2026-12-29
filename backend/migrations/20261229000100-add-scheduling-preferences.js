"use strict";
module.exports={
    async up(q,S){
        const key=(model,key)=>({type:S.INTEGER,primaryKey:true,allowNull:false,references:{model,key},onDelete:"CASCADE",onUpdate:"CASCADE"});
        const person=()=>key("volunteers","volunteer_id");
        const definitions={
            volunteer_availability:{volunteer_id:person(),weekday:{type:S.INTEGER,primaryKey:true,allowNull:false},
                start_time:{type:S.TIME,allowNull:false},end_time:{type:S.TIME,allowNull:false}},
            volunteer_unavailability:{volunteer_id:person(),off_date:{type:S.DATEONLY,allowNull:false,primaryKey:true}},
            shift_skills:{shift_id:key("shifts","shift_id"),skill_id:key("skills","skill_id")}
        };
        const existing=(await q.showAllTables()).map(t=>String(t).toLowerCase());
        for(const table of Object.keys(definitions))if(existing.includes(table))throw Error("Table already exists: "+table);
        const created=[];
        try{
            for(const [name,fields] of Object.entries(definitions)){
                await q.createTable(name,fields,{engine:"InnoDB"});
                created.push(name);
            }
        }catch(error){
            for(const name of created.reverse())await q.dropTable(name);
            throw error;
        }
    },
    async down(q){
        for(const name of ["shift_skills","volunteer_unavailability","volunteer_availability"])await q.dropTable(name);
    }
};
