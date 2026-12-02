
const express = require("express");
const multer = require("multer");
const { authenticate } = require("../../middleware/auth.middleware");
const { authorizeRoles } = require("../../middleware/role.middleware");
const controller = require("./inventory-tools.controller");

const router = express.Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 2 * 1024 * 1024,
        files: 1,
    },
    fileFilter: (req, file, callback) => {
        const isCsv =
            file.mimetype === "text/csv" ||
            file.originalname.toLowerCase().endsWith(".csv");

        if (!isCsv) {
            return callback(new Error("Only CSV files are allowed"));
        }

        callback(null, true);
    },
});

router.use(authenticate);

// Manager-only item CSV import.
router.post(
    "/items/import",
    authorizeRoles("MANAGER"),
    upload.single("file"),
    controller.importItems
);

// Manager and staff can create receipts.
// The movement service enforces staff location assignments.
router.post(
    "/receipts/bulk",
    controller.createBulkReceipts
);

// Export is scoped to the user's visible locations.
router.get("/stock/export", controller.exportStock);

// Handle upload errors with a JSON response.
router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError || error.message === "Only CSV files are allowed") {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }

    return next(error);
});

module.exports = router;
