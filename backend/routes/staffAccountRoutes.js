"use strict";

const express = require("express");

const router = express.Router();


const staffAccountController =
    require("../controllers/staffAccountController");


const {
    requireStaff
} = require("../middleware/authMiddleware");


// ======================================================
// PROTECT ALL STAFF ACCOUNT ROUTES
// ======================================================

router.use(requireStaff);


// ======================================================
// GET CURRENT STAFF ACCOUNT
// ======================================================

router.get(
    "/me",
    staffAccountController.getCurrentStaff
);


// ======================================================
// EXPORT ROUTER
// ======================================================

router.put("/me",staffAccountController.rename);
router.put("/me/password",staffAccountController.password);
module.exports = router;