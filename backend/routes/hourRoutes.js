"use strict";
const router=require("express").Router();
const hours=require("../controllers/hourController");
router.use(require("../middleware/authMiddleware").requireStaff);
router.get("/",hours.list);
router.get("/history/:id",hours.history);
router.post("/",hours.create);
router.put("/:id",hours.edit);
module.exports=router;
