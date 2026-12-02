
const itemService = require("./item.service");
const { z } = require("zod");

// Validation for creating an item
const createItemSchema = z.object({
    sku: z.string().trim().min(2).max(50),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).optional(),
    unitOfMeasure: z.string().trim().min(1).max(30),
    reorderLevel: z.coerce.number().min(0),
    categoryId: z.coerce.number().int().positive(),
});

// Validation for updating an item
const updateItemSchema = createItemSchema
    .omit({ sku: true })
    .partial()
    .refine(
        (data) => Object.keys(data).length > 0,
        "At least one field is required"
    );

// Helper for handling common errors
const handleItemError = (res, error, defaultMessage) => {
    const clientErrors = [
        "Category not found",
        "Item not found",
        "Archived items cannot be updated",
        "Item is already archived",
        "Item is not archived",
    ];

    if (clientErrors.includes(error.message)) {
        const statusCode =
            error.message === "Item not found" ||
            error.message === "Category not found"
                ? 404
                : 400;

        return res.status(statusCode).json({
            success: false,
            message: error.message,
        });
    }

    if (error.message.includes("SKU already exists")) {
        return res.status(409).json({
            success: false,
            message: error.message,
        });
    }

    console.error(defaultMessage, error);

    return res.status(500).json({
        success: false,
        message: defaultMessage,
    });
};

// POST /api/items
const createItem = async (req, res) => {
    try {
        const validation = createItemSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: validation.error.issues[0].message,
            });
        }

        const itemData = {
            ...validation.data,
            sku: validation.data.sku.toUpperCase(),
        };

        const item = await itemService.createItem(
            itemData,
            req.user.userId
        );

        return res.status(201).json({
            success: true,
            message: "Item created successfully",
            data: item,
        });
    } catch (error) {
        return handleItemError(res, error, "Unable to create item");
    }
};

// GET /api/items

// Validation for item listing, filtering and pagination
const getItemsQuerySchema = z.object({
    search: z.string().trim().max(100).optional(),

    categoryId: z.coerce.number().int().positive().optional(),

    locationId: z.coerce.number().int().positive().optional(),

    archived: z.enum(["all", "true", "false"]).optional(),

    includeArchived: z.enum(["true", "false"]).optional(),

    lowStock: z.enum(["true", "false"]).optional(),

    sortBy: z.enum([
        "name",
        "onHand",
        "reorderLevel",
    ]).optional(),

    sortOrder: z.enum(["asc", "desc"]).optional(),

    page: z.coerce.number().int().positive().optional(),

    limit: z.coerce.number().int().positive().max(100).optional(),
});

// GET /api/items
const getItems = async (req, res) => {
    try {
        const validation = getItemsQuerySchema.safeParse(req.query);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: validation.error.issues[0].message,
            });
        }

        const query = validation.data;

        // Backward compatibility with the old show-archived checkbox.
        let archived = query.archived;

        if (archived === undefined) {
            archived =
                query.includeArchived === "true"
                    ? "all"
                    : "false";
        }

        // Staff cannot access archived items.
        if (
            req.user.role !== "MANAGER" &&
            (archived === "all" || archived === "true")
        ) {
            return res.status(403).json({
                success: false,
                message: "Only managers can view archived items",
            });
        }

        const result = await itemService.getItems({
            search: query.search || "",
            categoryId: query.categoryId,
            locationId: query.locationId,
            archived,
            lowStock: query.lowStock === "true",
            sortBy: query.sortBy || "name",
            sortOrder: query.sortOrder || "asc",
            page: query.page || 1,
            limit: query.limit || 10,
            user: req.user,
        });

        return res.status(200).json({
            success: true,
            count: result.total,
            data: result.items,
            pagination: {
                total: result.total,
                page: result.page,
                limit: result.limit,
                totalPages: result.totalPages,
            },
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
            });
        }

        console.error("Unable to fetch items", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch items",
        });
    }
};


// GET /api/items/:id
const getItemById = async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid item ID",
            });
        }

        const includeArchived = req.user.role === "MANAGER";

        const item = await itemService.getItemById(id, includeArchived);

        return res.status(200).json({
            success: true,
            data: item,
        });
    } catch (error) {
        return handleItemError(res, error, "Unable to fetch item");
    }
};

// GET /api/items/:id/history
const getItemHistory = async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid item ID",
            });
        }

        const includeArchived = req.user.role === "MANAGER";

        const history = await itemService.getItemHistory(
            id,
            includeArchived
        );

        return res.status(200).json({
            success: true,
            count: history.length,
            data: history,
        });
    } catch (error) {
        return handleItemError(
            res,
            error,
            "Unable to fetch item history"
        );
    }
};

// PUT /api/items/:id
const updateItem = async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid item ID",
            });
        }

        const validation = updateItemSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: validation.error.issues[0].message,
            });
        }

        const item = await itemService.updateItem(
            id,
            validation.data,
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            message: "Item updated successfully",
            data: item,
        });
    } catch (error) {
        return handleItemError(res, error, "Unable to update item");
    }
};


// Validation for adding an item note
const addItemNoteSchema = z.object({
    note: z.string().trim().min(1).max(2000),
});


// PATCH /api/items/:id/archive
const archiveItem = async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid item ID",
            });
        }

        const item = await itemService.archiveItem(
            id,
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            message: "Item archived successfully",
            data: item,
        });
    } catch (error) {
        return handleItemError(res, error, "Unable to archive item");
    }
};

// PATCH /api/items/:id/restore
const restoreItem = async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid item ID",
            });
        }

        const item = await itemService.restoreItem(
            id,
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            message: "Item restored successfully",
            data: item,
        });
    } catch (error) {
        return handleItemError(res, error, "Unable to restore item");
    }
};


// POST /api/items/:id/notes
const addItemNote = async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid item ID",
            });
        }

        const validation = addItemNoteSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: validation.error.issues[0].message,
            });
        }

        // Managers can add notes to archived items.
        // Staff can add notes only to active items.
        const includeArchived = req.user.role === "MANAGER";

        const historyEvent = await itemService.addItemNote(
            id,
            validation.data.note,
            req.user.userId,
            includeArchived
        );

        return res.status(201).json({
            success: true,
            message: "Note added successfully",
            data: historyEvent,
        });
    } catch (error) {
        return handleItemError(
            res,
            error,
            "Unable to add item note"
        );
    }
};



module.exports = {
    createItem,
    getItems,
    getItemById,
    getItemHistory,
    addItemNote,
    updateItem,
    archiveItem,
    restoreItem,
};
