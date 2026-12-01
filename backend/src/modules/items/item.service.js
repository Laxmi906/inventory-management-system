
const prisma = require("../../config/database");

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
const getItems = async (includeArchived = false) => {
    return prisma.item.findMany({
        where: includeArchived ? {} : { isArchived: false },
        include: {
            category: true,
        },
        orderBy: {
            name: "asc",
        },
    });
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
const updateItem = async (id, itemData, userId) => {
    return prisma.$transaction(async (tx) => {
        const existingItem = await tx.item.findUnique({
            where: { id },
        });

        if (!existingItem) {
            throw new Error("Item not found");
        }

        if (existingItem.isArchived) {
            throw new Error("Archived items cannot be updated");
        }

        if (itemData.categoryId !== undefined) {
            const category = await tx.category.findUnique({
                where: { id: itemData.categoryId },
            });

            if (!category) {
                throw new Error("Category not found");
            }
        }

        const fieldsToTrack = [
            "name",
            "categoryId",
            "reorderLevel",
        ];

        const changes = [];

        for (const field of fieldsToTrack) {
            if (
                itemData[field] !== undefined &&
                String(itemData[field]) !== String(existingItem[field])
            ) {
                changes.push({
                    fieldName: field,
                    oldValue: String(existingItem[field]),
                    newValue: String(itemData[field]),
                });
            }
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
