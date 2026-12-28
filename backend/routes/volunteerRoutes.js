
const express = require("express");

const volunteerController =
    require("../controllers/volunteerController");

const volunteerAccountController =
    require("../controllers/volunteerAccountController");

const volunteerSkillController =
    require("../controllers/volunteerSkillController");

const {
    requireStaff
} = require("../middleware/authMiddleware");

const router = express.Router();


// Protect all volunteer management routes
router.use(requireStaff);

const directory = require("../controllers/volunteerDirectoryController");
router.get("/directory", directory.getVolunteerDirectory);


// GET all volunteers
router.get(
    "/",
    volunteerController.getAllVolunteers
);


// CREATE volunteer profile
router.post(
    "/",
    volunteerController.createVolunteer
);


// UPDATE volunteer profile
router.put(
    "/:id",
    volunteerController.updateVolunteer
);


// ACTIVATE OR DEACTIVATE volunteer
router.patch(
    "/:id/status",
    volunteerController.updateVolunteerStatus
);


// CREATE volunteer login account
router.post(
    "/:id/account",
    volunteerAccountController.createAccount
);


// RESET volunteer password
router.patch(
    "/:id/account/password",
    volunteerAccountController.resetPassword
);


// GET volunteer skills
router.get(
    "/:id/skills",
    volunteerSkillController.getVolunteerSkills
);


// UPDATE volunteer skills
router.put(
    "/:id/skills",
    volunteerSkillController.updateVolunteerSkills
);


module.exports = router;
