
const express = require("express");

const router = express.Router();

const { authenticate } = require("../../middleware/auth.middleware");
const { authorizeRoles } = require("../../middleware/role.middleware");

const {
    createLocation,
    getLocations,
    assignStaff,
    removeStaffAssignment,
    getAssignments,
} = require("./location.controller");

router.use(authenticate);

// Manager and staff can view their permitted locations
router.get("/", getLocations);

// Manager-only operations
router.post("/", authorizeRoles("MANAGER"), createLocation);
router.post("/assign", authorizeRoles("MANAGER"), assignStaff);
router.delete("/assign", authorizeRoles("MANAGER"), removeStaffAssignment);
router.get("/assignments", authorizeRoles("MANAGER"), getAssignments);

module.exports = router;
