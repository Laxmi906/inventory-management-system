
const { Prisma } = require("@prisma/client");
const prisma = require("../../config/database");
const { syncItemAlertCycle } = require("../alerts/alert.service");


const createError = (message, statusCode = 400) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

// Lock the item row so simultaneous movements cannot overspend stock.
const lockItem = async (tx, itemId) => {
    await tx.$queryRaw`
        SELECT id FROM Item
        WHERE id = ${itemId}
        FOR UPDATE
    `;

    const item = await tx.item.findUnique({
        where: { id: itemId },
    });

    if (!item) {
        throw createError("Item not found", 404);
    }

    if (item.isArchived) {
        throw createError("Archived items cannot receive new movements", 400);
    }

    return item;
};

// Staff can operate only at locations assigned to them.
const validateLocationAccess = async (tx, locationId, user) => {
    const location = await tx.location.findUnique({
        where: { id: locationId },
    });

    if (!location || !location.isActive) {
        throw createError("Location not found or inactive", 404);
    }

    if (user.role === "STAFF") {
        const assignment = await tx.userLocation.findUnique({
            where: {
                userId_locationId: {
                    userId: user.userId,
                    locationId,
                },
            },
        });

        if (!assignment) {
            throw createError(
                "You are not assigned to this location",
                403
            );
        }
    }

    return location;
};

// Calculate stock for one item at one location using the ledger.
const calculateLocationStock = async (tx, itemId, locationId) => {
    const movements = await tx.stockMovement.findMany({
        where: { itemId },
    });

    let stock = new Prisma.Decimal(0);

    for (const movement of movements) {
        const quantity = new Prisma.Decimal(movement.quantity);

        if (
            movement.movementType === "RECEIPT" &&
            movement.locationId === locationId
        ) {
            stock = stock.plus(quantity);
        }

        if (
            movement.movementType === "ISSUE" &&
            movement.locationId === locationId
        ) {
            stock = stock.minus(quantity);
        }

        if (movement.movementType === "TRANSFER") {
            if (movement.sourceLocationId === locationId) {
                stock = stock.minus(quantity);
            }

            if (movement.destinationLocationId === locationId) {
                stock = stock.plus(quantity);
            }
        }

        if (
            movement.movementType === "ADJUSTMENT" &&
            movement.locationId === locationId
        ) {
            stock =
                movement.adjustmentDirection === "INCREASE"
                    ? stock.plus(quantity)
                    : stock.minus(quantity);
        }
    }

    return stock;
};

// Record a receipt.
const createReceipt = async (data, user) => {
    return prisma.$transaction(async (tx) => {
        await lockItem(tx, data.itemId);
        await validateLocationAccess(tx, data.locationId, user);

                const movement = await tx.stockMovement.create({
            data: {
                itemId: data.itemId,
                movementType: "RECEIPT",
                quantity: new Prisma.Decimal(data.quantity),
                locationId: data.locationId,
                reason: data.reason || null,
                recordedById: user.userId,
            },
        });

        await syncItemAlertCycle(tx, data.itemId);

        return movement;
    });
};

// Record an issue after checking available stock.
const createIssue = async (data, user) => {
    return prisma.$transaction(async (tx) => {
        await lockItem(tx, data.itemId);
        await validateLocationAccess(tx, data.locationId, user);

        const availableStock = await calculateLocationStock(
            tx,
            data.itemId,
            data.locationId
        );

        const requestedQuantity = new Prisma.Decimal(data.quantity);

        if (availableStock.lessThan(requestedQuantity)) {
            throw createError(
                `Insufficient stock. Available quantity: ${availableStock.toString()}`,
                400
            );
        }

                const movement = await tx.stockMovement.create({
            data: {
                itemId: data.itemId,
                movementType: "ISSUE",
                quantity: requestedQuantity,
                locationId: data.locationId,
                reason: data.reason || null,
                recordedById: user.userId,
            },
        });

        await syncItemAlertCycle(tx, data.itemId);

        return movement;
    });
};

// Transfer stock atomically from one location to another.
const createTransfer = async (data, user) => {
    return prisma.$transaction(async (tx) => {
        await lockItem(tx, data.itemId);

        if (data.sourceLocationId === data.destinationLocationId) {
            throw createError(
                "Source and destination locations must be different"
            );
        }

        await validateLocationAccess(tx, data.sourceLocationId, user);
        await validateLocationAccess(tx, data.destinationLocationId, user);

        const availableStock = await calculateLocationStock(
            tx,
            data.itemId,
            data.sourceLocationId
        );

        const requestedQuantity = new Prisma.Decimal(data.quantity);

        if (availableStock.lessThan(requestedQuantity)) {
            throw createError(
                `Insufficient stock at source location. Available quantity: ${availableStock.toString()}`,
                400
            );
        }

                const movement = await tx.stockMovement.create({
            data: {
                itemId: data.itemId,
                movementType: "TRANSFER",
                quantity: requestedQuantity,
                sourceLocationId: data.sourceLocationId,
                destinationLocationId: data.destinationLocationId,
                reason: data.reason || null,
                recordedById: user.userId,
            },
        });

        await syncItemAlertCycle(tx, data.itemId);

        return movement;
    });
};

// Only managers can make stock adjustments.
const createAdjustment = async (data, user) => {
    if (user.role !== "MANAGER") {
        throw createError(
            "Only managers can adjust stock",
            403
        );
    }

    return prisma.$transaction(async (tx) => {
        await lockItem(tx, data.itemId);
        await validateLocationAccess(tx, data.locationId, user);

        const requestedQuantity = new Prisma.Decimal(data.quantity);

        if (data.adjustmentDirection === "DECREASE") {
            const availableStock = await calculateLocationStock(
                tx,
                data.itemId,
                data.locationId
            );

            if (availableStock.lessThan(requestedQuantity)) {
                throw createError(
                    `Insufficient stock. Available quantity: ${availableStock.toString()}`,
                    400
                );
            }
        }

                const movement = await tx.stockMovement.create({
            data: {
                itemId: data.itemId,
                movementType: "ADJUSTMENT",
                quantity: requestedQuantity,
                locationId: data.locationId,
                adjustmentDirection: data.adjustmentDirection,
                reason: data.reason,
                recordedById: user.userId,
            },
        });

        await syncItemAlertCycle(tx, data.itemId);

        return movement;
    });
};

// Check whether a user is allowed to view an item's movement data.
const getReadableItem = async (itemId, user) => {
    const item = await prisma.item.findUnique({
        where: { id: itemId },
    });

    if (!item) {
        throw createError("Item not found", 404);
    }

    if (item.isArchived && user.role === "STAFF") {
        throw createError(
            "You cannot view archived items",
            403
        );
    }

    return item;
};

// Calculate balances at all visible locations.
const getItemStock = async (itemId, user) => {
    const item = await getReadableItem(itemId, user);

    let locationFilter = {};

    if (user.role === "STAFF") {
        const assignments = await prisma.userLocation.findMany({
            where: { userId: user.userId },
            select: { locationId: true },
        });

        locationFilter = {
            id: {
                in: assignments.map((assignment) => assignment.locationId),
            },
        };
    }

    const locations = await prisma.location.findMany({
        where: locationFilter,
        orderBy: { name: "asc" },
    });

    const movements = await prisma.stockMovement.findMany({
        where: { itemId },
    });

    const stockByLocation = new Map();

    for (const location of locations) {
        stockByLocation.set(
            location.id,
            new Prisma.Decimal(0)
        );
    }

    for (const movement of movements) {
        const quantity = new Prisma.Decimal(movement.quantity);

        const updateStock = (locationId, amount) => {
            if (!stockByLocation.has(locationId)) return;

            stockByLocation.set(
                locationId,
                stockByLocation.get(locationId).plus(amount)
            );
        };

        if (movement.movementType === "RECEIPT") {
            updateStock(movement.locationId, quantity);
        }

        if (movement.movementType === "ISSUE") {
            updateStock(movement.locationId, quantity.negated());
        }

        if (movement.movementType === "TRANSFER") {
            updateStock(movement.sourceLocationId, quantity.negated());
            updateStock(movement.destinationLocationId, quantity);
        }

        if (movement.movementType === "ADJUSTMENT") {
            const adjustment =
                movement.adjustmentDirection === "INCREASE"
                    ? quantity
                    : quantity.negated();

            updateStock(movement.locationId, adjustment);
        }
    }

    const locationStocks = locations.map((location) => ({
        location,
        quantity: stockByLocation.get(location.id).toString(),
    }));

    const totalQuantity = Array.from(
        stockByLocation.values()
    ).reduce(
        (total, quantity) => total.plus(quantity),
        new Prisma.Decimal(0)
    );

    return {
        item,
        locations: locationStocks,
        totalQuantity: totalQuantity.toString(),
    };
};

// Retrieve movement history, scoped to locations assigned to staff.

const getItemMovementHistory = async (itemId, user) => {
    await getReadableItem(itemId, user);

    const movements = await prisma.stockMovement.findMany({
        where: { itemId },
        include: {
            recordedBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                },
            },
            location: true,
            sourceLocation: true,
            destinationLocation: true,
        },
        orderBy: { createdAt: "desc" },
    });

    // Managers can see complete movement history.
    if (user.role === "MANAGER") {
        return movements;
    }

    // Get locations assigned to the staff member.
    const assignments = await prisma.userLocation.findMany({
        where: { userId: user.userId },
        select: { locationId: true },
    });

    const assignedLocationIds = new Set(
        assignments.map((assignment) => assignment.locationId)
    );

    return movements
        .filter((movement) => {
            if (movement.movementType === "TRANSFER") {
                return (
                    assignedLocationIds.has(movement.sourceLocationId) ||
                    assignedLocationIds.has(movement.destinationLocationId)
                );
            }

            return assignedLocationIds.has(movement.locationId);
        })
        .map((movement) => {
            if (movement.movementType !== "TRANSFER") {
                return movement;
            }

            const sourceAssigned = assignedLocationIds.has(
                movement.sourceLocationId
            );

            const destinationAssigned = assignedLocationIds.has(
                movement.destinationLocationId
            );

            return {
                ...movement,

                // Hide unassigned source location details.
                sourceLocationId: sourceAssigned
                    ? movement.sourceLocationId
                    : null,

                sourceLocation: sourceAssigned
                    ? movement.sourceLocation
                    : null,

                // Hide unassigned destination location details.
                destinationLocationId: destinationAssigned
                    ? movement.destinationLocationId
                    : null,

                destinationLocation: destinationAssigned
                    ? movement.destinationLocation
                    : null,
            };
        });
};

module.exports = {
    createReceipt,
    createIssue,
    createTransfer,
    createAdjustment,
    getItemStock,
    getItemMovementHistory,
};
