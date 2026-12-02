
const { z } = require("zod");
const movementService = require("./movement.service");

const idSchema = z.coerce.number().int().positive();

const quantitySchema = z
    .union([z.string(), z.number()])
    .transform((value) => String(value).trim())
    .refine(
        (value) =>
            /^\d+(\.\d{1,3})?$/.test(value) &&
            Number(value) > 0 &&
            Number.isFinite(Number(value)),
        "Quantity must be a positive number with at most 3 decimal places"
    );

const optionalReasonSchema = z
    .string()
    .trim()
    .max(1000)
    .optional()
    .or(z.literal(""));

const receiptSchema = z.object({
    itemId: idSchema,
    locationId: idSchema,
    quantity: quantitySchema,
    reason: optionalReasonSchema,
});

const issueSchema = receiptSchema;

const transferSchema = z.object({
    itemId: idSchema,
    sourceLocationId: idSchema,
    destinationLocationId: idSchema,
    quantity: quantitySchema,
    reason: optionalReasonSchema,
});

const adjustmentSchema = z.object({
    itemId: idSchema,
    locationId: idSchema,
    quantity: quantitySchema,
    adjustmentDirection: z.enum(["INCREASE", "DECREASE"]),
    reason: z.string().trim().min(3).max(1000),
});

const handleError = (res, error) => {
    console.error("Movement API error:", error);

    res.status(error.statusCode || 500).json({
        success: false,
        message:
            error.statusCode
                ? error.message
                : "Internal server error",
    });
};

const createReceipt = async (req, res) => {
    try {
        const validation = receiptSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: validation.error.issues[0].message,
            });
        }

        const movement = await movementService.createReceipt(
            validation.data,
            req.user
        );

        return res.status(201).json({
            success: true,
            message: "Stock received successfully",
            data: movement,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const createIssue = async (req, res) => {
    try {
        const validation = issueSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: validation.error.issues[0].message,
            });
        }

        const movement = await movementService.createIssue(
            validation.data,
            req.user
        );

        return res.status(201).json({
            success: true,
            message: "Stock issued successfully",
            data: movement,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const createTransfer = async (req, res) => {
    try {
        const validation = transferSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: validation.error.issues[0].message,
            });
        }

        const movement = await movementService.createTransfer(
            validation.data,
            req.user
        );

        return res.status(201).json({
            success: true,
            message: "Stock transferred successfully",
            data: movement,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const createAdjustment = async (req, res) => {
    try {
        const validation = adjustmentSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: validation.error.issues[0].message,
            });
        }

        const movement = await movementService.createAdjustment(
            validation.data,
            req.user
        );

        return res.status(201).json({
            success: true,
            message: "Stock adjusted successfully",
            data: movement,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getItemStock = async (req, res) => {
    try {
        const validation = idSchema.safeParse(req.params.itemId);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid item ID",
            });
        }

        const stock = await movementService.getItemStock(
            validation.data,
            req.user
        );

        return res.status(200).json({
            success: true,
            message: "Stock details retrieved successfully",
            data: stock,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getItemMovementHistory = async (req, res) => {
    try {
        const validation = idSchema.safeParse(req.params.itemId);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid item ID",
            });
        }

        const movements = await movementService.getItemMovementHistory(
            validation.data,
            req.user
        );

        return res.status(200).json({
            success: true,
            message: "Movement history retrieved successfully",
            count: movements.length,
            data: movements,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

module.exports = {
    createReceipt,
    createIssue,
    createTransfer,
    createAdjustment,
    getItemStock,
    getItemMovementHistory,
};
