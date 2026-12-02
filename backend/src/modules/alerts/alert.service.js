const { Prisma } = require("@prisma/client");
const prisma = require("../../config/database");

// Calculate total stock across every location from the immutable ledger.
const calculateTotalStock = async (tx, itemId) => {
    const movements = await tx.stockMovement.findMany({
        where: { itemId },
        select: {
            movementType: true,
            quantity: true,
            adjustmentDirection: true,
        },
    });

    let total = new Prisma.Decimal(0);

    for (const movement of movements) {
        const quantity = new Prisma.Decimal(movement.quantity);

        if (movement.movementType === "RECEIPT") {
            total = total.plus(quantity);
        }

        if (movement.movementType === "ISSUE") {
            total = total.minus(quantity);
        }

        if (movement.movementType === "ADJUSTMENT") {
            total =
                movement.adjustmentDirection === "INCREASE"
                    ? total.plus(quantity)
                    : total.minus(quantity);
        }

        // A transfer decreases one location and increases another.
        // Its effect on total inventory is zero.
    }

    return total;
};

// Synchronize one item's alert cycle inside the caller's transaction.
const syncItemAlertCycle = async (tx, itemId) => {
    const item = await tx.item.findUnique({
        where: { id: itemId },
    });

    if (!item || item.isArchived) {
        return null;
    }

    const totalStock = await calculateTotalStock(tx, itemId);
    const reorderLevel = new Prisma.Decimal(item.reorderLevel);

    const activeCycle = await tx.stockAlertCycle.findFirst({
        where: {
            itemId,
            resolvedAt: null,
        },
        orderBy: {
            triggeredAt: "desc",
        },
    });

    // Stock is low and no unresolved cycle exists.
    if (totalStock.lessThanOrEqualTo(reorderLevel) && !activeCycle) {
        return tx.stockAlertCycle.create({
            data: {
                itemId,
            },
        });
    }

    // Stock has recovered. Resolve the current cycle.
    if (totalStock.greaterThan(reorderLevel) && activeCycle) {
        return tx.stockAlertCycle.update({
            where: {
                id: activeCycle.id,
            },
            data: {
                resolvedAt: new Date(),
            },
        });
    }

    // Keep the existing cycle, including a dismissed cycle,
    // while stock remains at or below the reorder level.
    return activeCycle;
};

// Initialize and retrieve alert cycles for the manager.
// Existing low-stock items are also detected when this endpoint is opened.
const getAlertCycles = async () => {
    const items = await prisma.item.findMany({
        where: {
            isArchived: false,
        },
        select: {
            id: true,
        },
        orderBy: {
            id: "asc",
        },
    });

    for (const item of items) {
        await prisma.$transaction(async (tx) => {
            // Serialize alert checks with stock movements for this item.
            await tx.$queryRaw`
                SELECT id FROM Item
                WHERE id = ${item.id}
                FOR UPDATE
            `;

            await syncItemAlertCycle(tx, item.id);
        });
    }

    return prisma.stockAlertCycle.findMany({
        include: {
            item: {
                select: {
                    id: true,
                    sku: true,
                    name: true,
                    reorderLevel: true,
                    isArchived: true,
                },
            },
            dismissedBy: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
        },
        orderBy: {
            triggeredAt: "desc",
        },
    });
};

// Dismiss an unresolved alert cycle. Managers only.
const dismissAlertCycle = async (cycleId, userId) => {
    const existingCycle = await prisma.stockAlertCycle.findUnique({
        where: {
            id: cycleId,
        },
    });

    if (!existingCycle) {
        const error = new Error("Alert cycle not found");
        error.statusCode = 404;
        throw error;
    }

    return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
            SELECT id FROM Item
            WHERE id = ${existingCycle.itemId}
            FOR UPDATE
        `;

        const cycle = await tx.stockAlertCycle.findUnique({
            where: {
                id: cycleId,
            },
        });

        if (!cycle || cycle.resolvedAt) {
            const error = new Error(
                "This alert cycle is no longer active"
            );
            error.statusCode = 400;
            throw error;
        }

        if (cycle.dismissedAt) {
            return cycle;
        }

        return tx.stockAlertCycle.update({
            where: {
                id: cycleId,
            },
            data: {
                dismissedAt: new Date(),
                dismissedById: userId,
            },
        });
    });
};

module.exports = {
    syncItemAlertCycle,
    getAlertCycles,
    dismissAlertCycle,
};