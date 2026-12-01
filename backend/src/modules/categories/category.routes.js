
const express = require("express");

const {
    createCategory,
    getCategories,
} = require("./category.controller");

const { authenticate } = require("../../middleware/auth.middleware");
const { authorizeRoles } = require("../../middleware/role.middleware");

const router = express.Router();

// All category routes require login
router.use(authenticate);

// Manager and staff can view categories
router.get("/", getCategories);

// Only manager can create categories
router.post(
    "/",
    authorizeRoles("MANAGER"),
    createCategory
);

module.exports = router;
