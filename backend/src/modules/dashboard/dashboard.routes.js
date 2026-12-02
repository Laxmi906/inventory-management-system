
const express = require("express");
const { authenticate } = require("../../middleware/auth.middleware");
const dashboardController = require("./dashboard.controller");

const router = express.Router();

router.get("/", authenticate, dashboardController.getDashboard);

module.exports = router;
