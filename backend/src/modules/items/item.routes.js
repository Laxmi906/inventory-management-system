
const express = require("express");

const {
    createItem,
    getItems,
    getItemById,
    getItemHistory,
    addItemNote,
    updateItem,
    archiveItem,
    restoreItem,
} = require("./item.controller");

const { authenticate } = require("../../middleware/auth.middleware");
const { authorizeRoles } = require("../../middleware/role.middleware");

const router = express.Router();

// All item routes require authentication
router.use(authenticate);

// Manager and staff can view items and item history
router.get("/", getItems);
router.get("/:id/history", getItemHistory);
router.get("/:id", getItemById);
// Managers and staff can add notes to item history
router.post("/:id/notes", addItemNote);

// Only manager can create items
router.post(
    "/",
    authorizeRoles("MANAGER"),
    createItem
);

// Only manager can update items
router.put(
    "/:id",
    authorizeRoles("MANAGER"),
    updateItem
);

// Only manager can archive items
router.patch(
    "/:id/archive",
    authorizeRoles("MANAGER"),
    archiveItem
);

// Only manager can restore items
router.patch(
    "/:id/restore",
    authorizeRoles("MANAGER"),
    restoreItem
);

module.exports = router;
