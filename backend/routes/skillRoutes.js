
const express = require("express");

const skillController =
    require("../controllers/skillController");

const {
    requireStaff
} = require("../middleware/authMiddleware");

const router = express.Router();


// Protect all skill management routes
router.use(requireStaff);


// GET all skills
router.get(
    "/",
    skillController.getAllSkills
);


// CREATE a new skill
router.post(
    "/",
    skillController.createSkill
);


router.patch("/:id", skillController.renameSkill);
router.delete("/:id", skillController.deleteSkill);

module.exports = router;
