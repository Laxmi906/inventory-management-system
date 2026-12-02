const express = require("express");
const { authenticate } = require("../../middleware/auth.middleware");
const { authorizeRoles } = require("../../middleware/role.middleware");
const alertController = require("./alert.controller");

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles("MANAGER"));

router.get("/", alertController.getAlerts);
router.patch("/:id/dismiss", alertController.dismissAlert);

module.exports = router;