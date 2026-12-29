"use strict";
module.exports=(sequelize,T)=>{
    const model=sequelize.define("DayOff",{
        volunteer_id:{type:T.INTEGER,allowNull:false,primaryKey:true},
        off_date:{type:T.DATEONLY,allowNull:false,primaryKey:true}
    },{tableName:"volunteer_unavailability",timestamps:false});
    model.associate=db=>{
        model.belongsTo(db.Volunteer,{foreignKey:"volunteer_id"});
        db.Volunteer.hasMany(model,{foreignKey:"volunteer_id",as:"volunteer_unavailability"});
    };
    return model;
};
