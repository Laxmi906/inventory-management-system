
const express = require("express");
const { authenticate } = require("../../middleware/auth.middleware");
const { authorizeRoles } = require("../../middleware/role.middleware");

const movementController = require("./movement.controller");

const router = express.Router();

router.use(authenticate);

// Receipt
router.post("/receipt", movementController.createReceipt);

// Issue
router.post("/issue", movementController.createIssue);

// Transfer
router.post("/transfer", movementController.createTransfer);

// Adjustment — manager only
router.post(
    "/adjustment",
    authorizeRoles("MANAGER"),
    movementController.createAdjustment
);

// Stock balance for an item
router.get("/stock/:itemId", movementController.getItemStock);

// Movement history for an item
router.get(
    "/item/:itemId",
    movementController.getItemMovementHistory
);

module.exports = router;
