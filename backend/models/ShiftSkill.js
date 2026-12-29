"use strict";
module.exports=(sequelize,T)=>{
    const model=sequelize.define("ShiftSkill",{
        shift_id:{type:T.INTEGER,allowNull:false,primaryKey:true},
        skill_id:{type:T.INTEGER,allowNull:false,primaryKey:true}
    },{tableName:"shift_skills",timestamps:false});
    model.associate=db=>{
        model.belongsTo(db.Shift,{foreignKey:"shift_id"});
        model.belongsTo(db.Skill,{foreignKey:"skill_id"});
        db.Shift.belongsToMany(db.Skill,{through:model,as:"targetSkills",foreignKey:"shift_id",otherKey:"skill_id"});
    };
    return model;
};
