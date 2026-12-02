
const prisma = require("../../config/database");

const getWeekStart = (date) => {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);

    const day = result.getDay();
    const daysSinceMonday = (day + 6) % 7;

    result.setDate(result.getDate() - daysSinceMonday);

    return result;
};

const getDateKey = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const getDashboardData = async (user) => {
    // Find the locations visible to this user.
    let visibleLocationIds;

    if (user.role === "MANAGER") {
        const locations = await prisma.location.findMany({
            select: { id: true },
        });

        visibleLocationIds = locations.map((location) => location.id);
    } else {
        const assignments = await prisma.userLocation.findMany({
            where: {
                userId: user.userId,
                location: {
                    isActive: true,
                },
            },
            select: {
                locationId: true,
            },
        });

        visibleLocationIds = assignments.map(
            (assignment) => assignment.locationId
        );
    }

    const visibleLocationSet = new Set(visibleLocationIds);

    // Load active items and their categories.
    const items = await prisma.item.findMany({
        where: {
            isArchived: false,
        },
        include: {
            category: {
                select: {
                    id: true,
                    name: true,
                },
            },
        },
        orderBy: {
            name: "asc",
        },
    });

    // Load locations visible in the dashboard.
    const locations = await prisma.location.findMany({
        where: {
            id: {
                in: visibleLocationIds,
            },
        },
        orderBy: {
            name: "asc",
        },
    });

    // Read the immutable stock ledger.
    const movements = await prisma.stockMovement.findMany({
        select: {
            id: true,
            itemId: true,
            movementType: true,
            quantity: true,
            locationId: true,
            sourceLocationId: true,
            destinationLocationId: true,
            adjustmentDirection: true,
            createdAt: true,
        },
        orderBy: {
            createdAt: "asc",
        },
    });

    // Calculate stock for each item at each visible location.
    const stockByItemLocation = new Map();

    const addStockEffect = (itemId, locationId, effect) => {
        if (
            locationId === null ||
            locationId === undefined ||
            !visibleLocationSet.has(locationId)
        ) {
            return;
        }

        const key = `${itemId}-${locationId}`;
        const current = stockByItemLocation.get(key) || 0;

        stockByItemLocation.set(key, current + effect);
    };

    for (const movement of movements) {
        const quantity = Number(movement.quantity);

        switch (movement.movementType) {
            case "RECEIPT":
                addStockEffect(
                    movement.itemId,
                    movement.locationId,
                    quantity
                );
                break;

            case "ISSUE":
                addStockEffect(
                    movement.itemId,
                    movement.locationId,
                    -quantity
                );
                break;

            case "TRANSFER":
                addStockEffect(
                    movement.itemId,
                    movement.sourceLocationId,
                    -quantity
                );

                addStockEffect(
                    movement.itemId,
                    movement.destinationLocationId,
                    quantity
                );
                break;

            case "ADJUSTMENT":
                addStockEffect(
                    movement.itemId,
                    movement.locationId,
                    movement.adjustmentDirection === "INCREASE"
                        ? quantity
                        : -quantity
                );
                break;

            default:
                break;
        }
    }

    // Calculate total visible stock for every active item.
    const itemStock = new Map();

    for (const item of items) {
        let total = 0;

        for (const locationId of visibleLocationIds) {
            total +=
                stockByItemLocation.get(`${item.id}-${locationId}`) || 0;
        }

        itemStock.set(item.id, total);
    }

    // 1. Active item count.
    const activeItems = items.length;

    // 2. Low-stock count.
    // For managers this uses all locations.
    // For staff this uses only their assigned locations.
    const lowStockItems = items.filter((item) => {
        const availableStock = itemStock.get(item.id) || 0;

        return availableStock <= Number(item.reorderLevel);
    });

    // 3. Movements today.
    // A transfer is visible when either endpoint is visible.
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    const isMovementVisible = (movement) => {
        if (user.role === "MANAGER") {
            return true;
        }

        if (movement.movementType === "TRANSFER") {
            return (
                visibleLocationSet.has(movement.sourceLocationId) ||
                visibleLocationSet.has(movement.destinationLocationId)
            );
        }

        return visibleLocationSet.has(movement.locationId);
    };

    const movementsToday = movements.filter((movement) => {
        return (
            movement.createdAt >= todayStart &&
            movement.createdAt <= now &&
            isMovementVisible(movement)
        );
    }).length;

    // 4. Distinct items moved this week.
    const currentWeekStart = getWeekStart(now);

    const itemsMovedThisWeek = new Set(
        movements
            .filter((movement) => {
                return (
                    movement.createdAt >= currentWeekStart &&
                    movement.createdAt <= now &&
                    isMovementVisible(movement)
                );
            })
            .map((movement) => movement.itemId)
    ).size;

    // 5. Stock by category.
    const categoryStockMap = new Map();

    for (const item of items) {
        const categoryId = item.category.id;
        const categoryName = item.category.name;
        const quantity = itemStock.get(item.id) || 0;

        const existing = categoryStockMap.get(categoryId) || {
            categoryId,
            categoryName,
            quantity: 0,
        };

        existing.quantity += quantity;
        categoryStockMap.set(categoryId, existing);
    }

    const stockByCategory = Array.from(
        categoryStockMap.values()
    ).map((category) => ({
        ...category,
        quantity: Number(category.quantity.toFixed(3)),
    }));

    // 6. Stock by location.
    const stockByLocation = locations.map((location) => {
        let quantity = 0;

        for (const item of items) {
            quantity +=
                stockByItemLocation.get(
                    `${item.id}-${location.id}`
                ) || 0;
        }

        return {
            locationId: location.id,
            locationName: location.name,
            locationCode: location.code,
            quantity: Number(quantity.toFixed(3)),
        };
    });

    // 7. Receipts and issues over the last 8 calendar weeks.
    // Weeks run Monday to Sunday, including the current week.
    const weeklyData = [];
    const weeklyMap = new Map();

    for (let offset = 7; offset >= 0; offset--) {
        const weekStart = new Date(currentWeekStart);
        weekStart.setDate(weekStart.getDate() - offset * 7);

        const key = getDateKey(weekStart);

        const week = {
            week: key,
            weekLabel: weekStart.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
            }),
            receipts: 0,
            issues: 0,
        };

        weeklyData.push(week);
        weeklyMap.set(key, week);
    }

    for (const movement of movements) {
        if (!isMovementVisible(movement)) {
            continue;
        }

        if (
            movement.movementType !== "RECEIPT" &&
            movement.movementType !== "ISSUE"
        ) {
            continue;
        }

        const movementWeek = getDateKey(
            getWeekStart(movement.createdAt)
        );

        const week = weeklyMap.get(movementWeek);

        if (!week) {
            continue;
        }

        if (movement.movementType === "RECEIPT") {
            week.receipts += Number(movement.quantity);
        } else {
            week.issues += Number(movement.quantity);
        }
    }

    return {
        summary: {
            activeItems,
            lowStockItems: lowStockItems.length,
            movementsToday,
            itemsMovedThisWeek,
        },
        stockByCategory,
        stockByLocation,
        weeklyMovements: weeklyData,
        lowStockItemList: lowStockItems.map((item) => ({
            id: item.id,
            sku: item.sku,
            name: item.name,
            categoryName: item.category.name,
            reorderLevel: Number(item.reorderLevel),
            onHandQuantity: Number(
                (itemStock.get(item.id) || 0).toFixed(3)
            ),
        })),
    };
};

module.exports = {
    getDashboardData,
};
