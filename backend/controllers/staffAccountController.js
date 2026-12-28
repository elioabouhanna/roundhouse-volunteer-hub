"use strict";

const {
    StaffUser
} = require("../models");


// ======================================================
// GET AUTHENTICATED STAFF ACCOUNT
// ======================================================

exports.getCurrentStaff = async (req, res) => {

    try {

        // Prevent caching of private account information.

        res.set("Cache-Control", "no-store");


        // Verify the authenticated staff session.

        if (
            !req.session ||
            !req.session.userId ||
            req.session.role !== "staff"
        ) {

            return res.status(401).json({

                success: false,

                message: "Authentication required."

            });

        }


        // Retrieve only the required account information.

        const staff = await StaffUser.findByPk(

            req.session.userId,

            {

                attributes: [

                    "user_id",

                    "name",

                    "email"

                ]

            }

        );


        // Handle accounts that no longer exist.

        if (!staff) {

            return res.status(401).json({

                success: false,

                message: "Staff account no longer exists."

            });

        }


        // Return authenticated account information.

        return res.status(200).json({

            success: true,

            data: {

                user_id: staff.user_id,

                name: staff.name,

                email: staff.email,

                role: "staff"

            }

        });


    } catch (error) {

        console.error(
            "Get current staff account error:",
            error.name
        );


        return res.status(500).json({

            success: false,

            message:
                "Unable to retrieve account information."

        });

    }

};
const bcrypt=require("bcrypt");
const {createPasswordFingerprint}=require("../utils/passwordFingerprint");
exports.rename=async(req,res)=>{
    const name=req.body?.name;
    if(typeof name!=="string"||!name.trim()||name.trim().length>100)
        return res.status(400).json({success:false,message:"Enter a name of up to 100 characters."});
    try{
        const staff=await StaffUser.findByPk(req.session.userId);
        if(!staff)return res.status(401).json({success:false,message:"Sign in again."});
        await staff.update({name:name.trim()});
        req.session.name=staff.name;
        return res.json({success:true,message:"Display name saved."});
    }catch{
        return res.status(500).json({success:false,message:"Unable to save your display name."});
    }
};
exports.password=async(req,res)=>{
    const {current,password,confirm}=req.body||{};
    const fail=(status,message)=>res.status(status).json({success:false,message});
    if(typeof current!=="string"||!current||typeof password!=="string"||
        password.trim().length<12||Buffer.byteLength(password)>72||password!==confirm)
        return fail(400,"Enter your current password and matching new passwords of 12 characters or more, up to 72 bytes.");
    try{
        const staff=await StaffUser.findByPk(req.session.userId);
        if(!staff||createPasswordFingerprint(staff.password_hash)!==req.session.passwordFingerprint||
            !await bcrypt.compare(current,staff.password_hash))
            return fail(403,"Check your current password.");
        if(await bcrypt.compare(password,staff.password_hash))return fail(400,"Choose a different password.");
        const hash=await bcrypt.hash(password,12);
        const [changed]=await StaffUser.update({password_hash:hash},{
            where:{user_id:req.session.userId,password_hash:staff.password_hash}
        });
        if(!changed)return fail(409,"Account changed. Sign in again.");
        req.session.destroy(()=>{
            res.clearCookie("connect.sid",{path:"/"});
            res.json({success:true,message:"Password changed. Sign in again."});
        });
    }catch{
        return fail(500,"Unable to change your password.");
    }
};
