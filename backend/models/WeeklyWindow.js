"use strict";
module.exports=(sequelize,T)=>{
    const model=sequelize.define("WeeklyWindow",{
        volunteer_id:{type:T.INTEGER,allowNull:false,primaryKey:true},
        weekday:{type:T.INTEGER,allowNull:false,primaryKey:true},
        start_time:{type:T.TIME,allowNull:false},
        end_time:{type:T.TIME,allowNull:false}
    },{tableName:"volunteer_availability",timestamps:false});
    model.associate=db=>{
        model.belongsTo(db.Volunteer,{foreignKey:"volunteer_id"});
        db.Volunteer.hasMany(model,{foreignKey:"volunteer_id",as:"volunteer_availability"});
    };
    return model;
};
