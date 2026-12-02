
const prisma = require("../../config/database");
const { Prisma } = require("@prisma/client");

// Create a new item and record its creation
const createItem = async (itemData, userId) => {
    return prisma.$transaction(async (tx) => {
        const category = await tx.category.findUnique({
            where: { id: itemData.categoryId },
        });

        if (!category) {
            throw new Error("Category not found");
        }

        const existingItem = await tx.item.findUnique({
            where: { sku: itemData.sku },
        });

        if (existingItem) {
            throw new Error("An item with this SKU already exists");
        }

        const item = await tx.item.create({
            data: {
                sku: itemData.sku,
                name: itemData.name,
                description: itemData.description ?? null,
                unitOfMeasure: itemData.unitOfMeasure,
                reorderLevel: itemData.reorderLevel,
                categoryId: itemData.categoryId,
                createdById: userId,
            },
            include: {
                category: true,
            },
        });

        await tx.itemHistoryEvent.create({
            data: {
                itemId: item.id,
                eventType: "ITEM_CREATED",
                actorId: userId,
            },
        });

        return item;
    });
};

// Get all items

// Get items with server-side search, filters, sorting and pagination.
// Stock is calculated from the immutable movement ledger.
const getItems = async (options = {}) => {
    const {
        search = "",
        categoryId,
        locationId,
        archived = "false",
        lowStock = false,
        sortBy = "name",
        sortOrder = "asc",
        page = 1,
        limit = 10,
        user,
    } = options;

    // Staff can only see stock at their assigned locations.
    let assignedLocationIds = [];

    if (user.role === "STAFF") {
        const assignments = await prisma.userLocation.findMany({
            where: { userId: user.userId },
            select: { locationId: true },
        });

        assignedLocationIds = assignments.map(
            (assignment) => assignment.locationId
        );
    }

    // Validate a requested location and enforce staff permissions.
    if (locationId !== undefined) {
        const location = await prisma.location.findUnique({
            where: { id: locationId },
            select: { id: true },
        });

        if (!location) {
            const error = new Error("Location not found");
            error.statusCode = 404;
            throw error;
        }

        if (
            user.role === "STAFF" &&
            !assignedLocationIds.includes(locationId)
        ) {
            const error = new Error(
                "You are not assigned to this location"
            );
            error.statusCode = 403;
            throw error;
        }
    }

    // Convert every ledger movement into its stock effect.
    const stockCtes = Prisma.sql`
        WITH movement_effects AS (
            SELECT
                itemId,
                locationId,
                quantity AS effect
            FROM StockMovement
            WHERE movementType = 'RECEIPT'

            UNION ALL

            SELECT
                itemId,
                locationId,
                -quantity AS effect
            FROM StockMovement
            WHERE movementType = 'ISSUE'

            UNION ALL

            SELECT
                itemId,
                sourceLocationId AS locationId,
                -quantity AS effect
            FROM StockMovement
            WHERE movementType = 'TRANSFER'

            UNION ALL

            SELECT
                itemId,
                destinationLocationId AS locationId,
                quantity AS effect
            FROM StockMovement
            WHERE movementType = 'TRANSFER'

            UNION ALL

            SELECT
                itemId,
                locationId,
                CASE
                    WHEN adjustmentDirection = 'INCREASE'
                    THEN quantity
                    ELSE -quantity
                END AS effect
            FROM StockMovement
            WHERE movementType = 'ADJUSTMENT'
        ),
        stock_by_location AS (
            SELECT
                itemId,
                locationId,
                SUM(effect) AS quantity
            FROM movement_effects
            WHERE locationId IS NOT NULL
            GROUP BY itemId, locationId
        ),
        stock_totals AS (
            SELECT
                itemId,
                SUM(quantity) AS totalQuantity
            FROM stock_by_location
            GROUP BY itemId
        ),
        visible_stock_totals AS (
            ${
                user.role === "MANAGER"
                    ? Prisma.sql`
                        SELECT
                            itemId,
                            totalQuantity AS visibleQuantity
                        FROM stock_totals
                    `
                    : assignedLocationIds.length > 0
                        ? Prisma.sql`
                            SELECT
                                itemId,
                                SUM(quantity) AS visibleQuantity
                            FROM stock_by_location
                            WHERE locationId IN (
                                ${Prisma.join(assignedLocationIds)}
                            )
                            GROUP BY itemId
                        `
                        : Prisma.sql`
                            SELECT
                                itemId,
                                SUM(quantity) AS visibleQuantity
                            FROM stock_by_location
                            WHERE 1 = 0
                            GROUP BY itemId
                        `
            }
        )
    `;

    // Build filters. The location filter changes the displayed stock,
    // but does not remove items with zero stock at that location.
    const conditions = [];

    if (archived !== "all") {
        conditions.push(
            Prisma.sql`i.isArchived = ${archived === "true"}`
        );
    }

    if (categoryId !== undefined) {
        conditions.push(
            Prisma.sql`i.categoryId = ${categoryId}`
        );
    }

    if (search.trim()) {
        const searchValue = `%${search.trim()}%`;

        conditions.push(
            Prisma.sql`(
                i.name LIKE ${searchValue}
                OR i.sku LIKE ${searchValue}
            )`
        );
    }

    // Low stock is always calculated using the total stock across
    // every location, not just the currently selected location.
    if (lowStock) {
        conditions.push(
            Prisma.sql`
                COALESCE(st.totalQuantity, 0) <= i.reorderLevel
            `
        );
    }

    const whereClause = conditions.length > 0
    ? Prisma.join(conditions, " AND ")
    : Prisma.sql`1 = 1`;

    // Determine which stock quantity is displayed and sorted.
    const onHandExpression =
        locationId !== undefined
            ? Prisma.sql`COALESCE(selectedStock.quantity, 0)`
            : Prisma.sql`COALESCE(vst.visibleQuantity, 0)`;

    const visibleTotalExpression =
    user.role === "MANAGER"
        ? Prisma.sql`COALESCE(st.totalQuantity, 0)`
        : Prisma.sql`COALESCE(vst.visibleQuantity, 0)`;        

    const sortExpressions = {
        name: Prisma.sql`i.name`,
        reorderLevel: Prisma.sql`i.reorderLevel`,
        onHand: onHandExpression,
    };

    const orderExpression = sortExpressions[sortBy];
    const direction = Prisma.raw(
        sortOrder === "desc" ? "DESC" : "ASC"
    );

    const offset = (page - 1) * limit;

    // Count all matching items before applying pagination.
    const countRows = await prisma.$queryRaw(Prisma.sql`
        ${stockCtes}
        SELECT COUNT(*) AS total
        FROM Item i
        LEFT JOIN stock_totals st
            ON st.itemId = i.id
        WHERE ${whereClause}
    `);

    // Fetch only the requested page.
    const rows = await prisma.$queryRaw(Prisma.sql`
        ${stockCtes}
        SELECT
            i.id,
            i.sku,
            i.name,
            i.description,
            i.unitOfMeasure,
            i.reorderLevel,
            i.isArchived,
            i.categoryId,
            i.createdById,
            i.createdAt,
            i.updatedAt,

            c.name AS categoryName,

            ${visibleTotalExpression} AS totalStockQuantity,

            ${onHandExpression} AS onHandQuantity

        FROM Item i

        INNER JOIN Category c
            ON c.id = i.categoryId

        LEFT JOIN stock_totals st
            ON st.itemId = i.id

        LEFT JOIN visible_stock_totals vst
            ON vst.itemId = i.id

        LEFT JOIN stock_by_location selectedStock
            ON selectedStock.itemId = i.id
            AND selectedStock.locationId = ${locationId ?? null}

        WHERE ${whereClause}

        ORDER BY ${orderExpression} ${direction}, i.id ASC

        LIMIT ${limit}
        OFFSET ${offset}
    `);

    const total = Number(countRows[0].total);

    const items = rows.map((row) => ({
        ...row,
        category: {
            id: row.categoryId,
            name: row.categoryName,
        },
    }));

    return {
        items,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
    };
};


// Get one item by ID
const getItemById = async (id, includeArchived = false) => {
    const item = await prisma.item.findUnique({
        where: { id },
        include: {
            category: true,
        },
    });

    if (!item || (item.isArchived && !includeArchived)) {
        throw new Error("Item not found");
    }

    return item;
};

// Get item history with actor details
const getItemHistory = async (id, includeArchived = false) => {
    const item = await prisma.item.findUnique({
        where: { id },
        select: {
            id: true,
            isArchived: true,
        },
    });

    if (!item || (item.isArchived && !includeArchived)) {
        throw new Error("Item not found");
    }

    return prisma.itemHistoryEvent.findMany({
        where: {
            itemId: id,
        },
        include: {
            actor: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
        },
        orderBy: [
            { createdAt: "desc" },
            { id: "desc" },
        ],
    });
};

// Update an item and record changed fields

// Update an item and record changed fields in readable form
const updateItem = async (id, itemData, userId) => {
    return prisma.$transaction(async (tx) => {
        const existingItem = await tx.item.findUnique({
            where: { id },
            include: {
                category: true,
            },
        });

        if (!existingItem) {
            throw new Error("Item not found");
        }

        if (existingItem.isArchived) {
            throw new Error("Archived items cannot be updated");
        }

        // Resolve the category so the timeline stores names, not IDs.
        let newCategory = existingItem.category;

        if (itemData.categoryId !== undefined) {
            newCategory = await tx.category.findUnique({
                where: { id: itemData.categoryId },
            });

            if (!newCategory) {
                throw new Error("Category not found");
            }
        }

        const changes = [];

        if (
            itemData.name !== undefined &&
            itemData.name !== existingItem.name
        ) {
            changes.push({
                fieldName: "name",
                oldValue: existingItem.name,
                newValue: itemData.name,
            });
        }

        if (
            itemData.categoryId !== undefined &&
            itemData.categoryId !== existingItem.categoryId
        ) {
            changes.push({
                fieldName: "category",
                oldValue: existingItem.category.name,
                newValue: newCategory.name,
            });
        }

        if (
            itemData.reorderLevel !== undefined &&
            String(itemData.reorderLevel) !==
                String(existingItem.reorderLevel)
        ) {
            changes.push({
                fieldName: "reorderLevel",
                oldValue: String(existingItem.reorderLevel),
                newValue: String(itemData.reorderLevel),
            });
        }

        const updatedItem = await tx.item.update({
            where: { id },
            data: itemData,
            include: {
                category: true,
            },
        });

        if (changes.length > 0) {
            await tx.itemHistoryEvent.createMany({
                data: changes.map((change) => ({
                    itemId: id,
                    eventType: "FIELD_CHANGED",
                    fieldName: change.fieldName,
                    oldValue: change.oldValue,
                    newValue: change.newValue,
                    actorId: userId,
                })),
            });
        }

        return updatedItem;
    });
};


// Archive an item and record the action
const archiveItem = async (id, userId) => {
    return prisma.$transaction(async (tx) => {
        const item = await tx.item.findUnique({
            where: { id },
        });

        if (!item) {
            throw new Error("Item not found");
        }

        if (item.isArchived) {
            throw new Error("Item is already archived");
        }

        const archivedItem = await tx.item.update({
            where: { id },
            data: { isArchived: true },
        });

        await tx.itemHistoryEvent.create({
            data: {
                itemId: id,
                eventType: "ITEM_ARCHIVED",
                actorId: userId,
            },
        });

        return archivedItem;
    });
};

// Restore an item and record the action
const restoreItem = async (id, userId) => {
    return prisma.$transaction(async (tx) => {
        const item = await tx.item.findUnique({
            where: { id },
        });

        if (!item) {
            throw new Error("Item not found");
        }

        if (!item.isArchived) {
            throw new Error("Item is not archived");
        }

        const restoredItem = await tx.item.update({
            where: { id },
            data: { isArchived: false },
            include: {
                category: true,
            },
        });

        await tx.itemHistoryEvent.create({
            data: {
                itemId: id,
                eventType: "ITEM_RESTORED",
                actorId: userId,
            },
        });

        return restoredItem;
    });
};


// Add a note to an item's history
const addItemNote = async (id, note, userId, includeArchived = false) => {
    return prisma.$transaction(async (tx) => {
        const item = await tx.item.findUnique({
            where: { id },
            select: {
                id: true,
                isArchived: true,
            },
        });

        if (!item || (item.isArchived && !includeArchived)) {
            throw new Error("Item not found");
        }

        const historyEvent = await tx.itemHistoryEvent.create({
            data: {
                itemId: id,
                eventType: "NOTE_ADDED",
                note,
                actorId: userId,
            },
            include: {
                actor: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        });

        return historyEvent;
    });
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
