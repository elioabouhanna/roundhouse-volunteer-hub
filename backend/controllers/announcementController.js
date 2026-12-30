"use strict";
const {Announcement,StaffUser}=require("../models");
function action(method){
    return async(req,res)=>{
        const send=(status,message,data)=>res.status(status).json({success:status<400,message,data});
        try{
            if(method==="list"){
                const rows=await Announcement.findAll({
                    attributes:["announcement_id","title","message","pinned","created_at","updated_at"],
                    include:[{model:StaffUser,as:"creator",attributes:["name"]}],
                    order:[["pinned","DESC"],["created_at","DESC"],["announcement_id","DESC"]]
                });
                return send(200,"Announcements loaded.",rows);
            }
            const id=req.params.id;
            if(method!=="create"&&(!/^[1-9]\d*$/.test(id)||Number(id)>2147483647))
                return send(400,"Invalid announcement.");
            const where={announcement_id:id};
            if(method==="remove"){
                const removed=await Announcement.destroy({where});
                return removed?send(200,"Announcement removed."):send(404,"Announcement no longer exists.");
            }
            if(method==="pin"){
                const pinned=req.body?.pinned;
                if(typeof pinned!=="boolean")return send(400,"Choose pin or unpin.");
                const row=await Announcement.findByPk(id);
                if(!row)return send(404,"Announcement no longer exists.");
                // Pinning should not trigger a content edit or an inbox notification.
                await row.update({pinned},{silent:true});
                return send(200,pinned?"Announcement pinned.":"Announcement unpinned.");
            }
            const {title,message}=req.body||{};
            if(typeof title!=="string"||typeof message!=="string"||!title.trim()||!message.trim()||
                title.trim().length>150||message.trim().length>5000)
                return send(400,"Enter a title up to 150 characters and a message up to 5,000 characters.");
            const fields={title:title.trim(),message:message.trim()};
            if(method==="create"){
                if(req.body.pinned===true)fields.pinned=true;
                await Announcement.create({...fields,created_by:req.session.userId});
                return send(201,"Announcement published.");
            }
            const row=await Announcement.findByPk(id);
            if(!row)return send(404,"Announcement no longer exists.");
            await row.update(fields);
            return send(200,"Announcement updated.");
        }catch{
            return send(500,"Unable to process announcements. Please retry.");
        }
    };
}
for(const method of ["list","create","edit","remove","pin"])exports[method]=action(method);
