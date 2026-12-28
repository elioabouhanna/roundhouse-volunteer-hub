"use strict";
const router=require("express").Router();
const {requireAuth,requireStaff}=require("../middleware/authMiddleware");
const messages=require("../controllers/announcementController");
router.get("/",requireAuth,messages.list);
router.post("/",requireStaff,messages.create);
router.put("/:id",requireStaff,messages.edit);
router.delete("/:id",requireStaff,messages.remove);
module.exports=router;
