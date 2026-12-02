
const { Prisma } = require("@prisma/client");
const prisma = require("../../config/database");
const itemService = require("../items/item.service");
const movementService = require("../movements/movement.service");

const createError = (message, statusCode = 400) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

// Only expose known, safe application errors to the client.
const getSafeErrorMessage = (error, fallback) => {
    if (
        error.statusCode &&
        error.statusCode >= 400 &&
        error.statusCode < 500
    ) {
        return error.message;
    }

    if (error.code === "P2002") {
        return "An item with this SKU already exists";
    }

    if (
        error.message === "An item with this SKU already exists"
    ) {
        return error.message;
    }

    return fallback;
};

// Import each item independently so one failed row doesn't cancel valid rows.
const importItems = async (rows, user) => {
    const results = [];

    for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        const rowNumber = index + 2;

        try {
            const categoryName = row.categoryName.trim();

            const category = await prisma.category.findFirst({
                where: { name: categoryName },
            });

            if (!category) {
                throw createError(
                    `Category "${categoryName}" does not exist`
                );
            }

            const item = await itemService.createItem(
                {
                    sku: row.sku.trim(),
                    name: row.name.trim(),
                    description: row.description?.trim() || null,
                    unitOfMeasure: row.unitOfMeasure.trim(),
                    reorderLevel: String(row.reorderLevel),
                    categoryId: category.id,
                },
                user.userId
            );

            results.push({
                row: rowNumber,
                success: true,
                sku: row.sku,
                itemId: item.id,
                message: "Item imported successfully",
            });
        } catch (error) {
            console.error(
                `CSV item import failed at row ${rowNumber}:`,
                error
            );

            results.push({
                row: rowNumber,
                success: false,
                sku: row.sku || null,
                message: getSafeErrorMessage(
                    error,
                    "Unable to import this item"
                ),
            });
        }
    }

    return {
        totalRows: rows.length,
        imported: results.filter((result) => result.success).length,
        failed: results.filter((result) => !result.success).length,
        results,
    };
};

// Each receipt uses the existing movement service, preserving its
// transaction, item lock, location permission and stock ledger rules.
const createBulkReceipts = async (rows, user) => {
    const results = [];

    for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        const rowNumber = index + 1;

        try {
            const movement = await movementService.createReceipt(
                {
                    itemId: row.itemId,
                    locationId: row.locationId,
                    quantity: String(row.quantity),
                    reason: row.reason || "Bulk stock receipt",
                },
                user
            );

            results.push({
                row: rowNumber,
                success: true,
                movementId: movement.id,
                itemId: row.itemId,
                message: "Receipt recorded successfully",
            });
        } catch (error) {
            console.error(
                `Bulk receipt failed at row ${rowNumber}:`,
                error
            );

            results.push({
                row: rowNumber,
                success: false,
                itemId: row.itemId,
                message: getSafeErrorMessage(
                    error,
                    "Unable to record this receipt"
                ),
            });
        }
    }

    return {
        totalRows: rows.length,
        successful: results.filter((result) => result.success).length,
        failed: results.filter((result) => !result.success).length,
        results,
    };
};

// Neutralize spreadsheet formulas in user-controlled CSV values.
const csvEscape = (value) => {
    let text = value === null || value === undefined
        ? ""
        : String(value);

    if (/^[=+\-@\t\r]/.test(text)) {
        text = `'${text}`;
    }

    return `"${text.replace(/"/g, '""')}"`;
};

// Export every active item/location combination, including zero stock.
const exportStock = async (user) => {
    const locationWhere = {
        isActive: true,
        ...(user.role === "STAFF"
            ? {
                staffAssignments: {
                    some: { userId: user.userId },
                },
            }
            : {}),
    };

    const [items, locations, movements] = await Promise.all([
        prisma.item.findMany({
            where: { isArchived: false },
            include: { category: true },
            orderBy: { name: "asc" },
        }),
        prisma.location.findMany({
            where: locationWhere,
            orderBy: { name: "asc" },
        }),
        prisma.stockMovement.findMany({
            where: {
                item: { isArchived: false },
            },
            select: {
                itemId: true,
                movementType: true,
                quantity: true,
                locationId: true,
                sourceLocationId: true,
                destinationLocationId: true,
                adjustmentDirection: true,
            },
        }),
    ]);

    const stock = new Map();

    const keyFor = (itemId, locationId) =>
        `${itemId}:${locationId}`;

    for (const item of items) {
        for (const location of locations) {
            stock.set(
                keyFor(item.id, location.id),
                new Prisma.Decimal(0)
            );
        }
    }

    const addStock = (itemId, locationId, amount) => {
        if (locationId === null || locationId === undefined) return;

        const key = keyFor(itemId, locationId);

        if (!stock.has(key)) return;

        stock.set(key, stock.get(key).plus(amount));
    };

    for (const movement of movements) {
        const quantity = new Prisma.Decimal(movement.quantity);

        if (movement.movementType === "RECEIPT") {
            addStock(movement.itemId, movement.locationId, quantity);
        } else if (movement.movementType === "ISSUE") {
            addStock(
                movement.itemId,
                movement.locationId,
                quantity.negated()
            );
        } else if (movement.movementType === "TRANSFER") {
            addStock(
                movement.itemId,
                movement.sourceLocationId,
                quantity.negated()
            );
            addStock(
                movement.itemId,
                movement.destinationLocationId,
                quantity
            );
        } else if (movement.movementType === "ADJUSTMENT") {
            addStock(
                movement.itemId,
                movement.locationId,
                movement.adjustmentDirection === "INCREASE"
                    ? quantity
                    : quantity.negated()
            );
        }
    }

    const lines = [
        [
            "SKU",
            "Item Name",
            "Category",
            "Unit of Measure",
            "Location Code",
            "Location Name",
            "On Hand",
            "Reorder Level",
        ].map(csvEscape).join(","),
    ];

    for (const item of items) {
        for (const location of locations) {
            const quantity = stock.get(
                keyFor(item.id, location.id)
            );

            lines.push([
                item.sku,
                item.name,
                item.category.name,
                item.unitOfMeasure,
                location.code,
                location.name,
                quantity.toFixed(3),
                new Prisma.Decimal(item.reorderLevel).toFixed(3),
            ].map(csvEscape).join(","));
        }
    }

    return lines.join("\r\n");
};

module.exports = {
    importItems,
    createBulkReceipts,
    exportStock,
};
