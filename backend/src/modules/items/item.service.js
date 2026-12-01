
const prisma = require("../../config/database");

// Create a new item
const createItem = async (itemData, userId) => {
    // Check whether the category exists
    const category = await prisma.category.findUnique({
        where: { id: itemData.categoryId },
    });

    if (!category) {
        throw new Error("Category not found");
    }

    // Check for duplicate SKU
    const existingItem = await prisma.item.findUnique({
        where: { sku: itemData.sku },
    });

    if (existingItem) {
        throw new Error("An item with this SKU already exists");
    }

    return prisma.item.create({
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

// Update an item
const updateItem = async (id, itemData) => {
    const existingItem = await prisma.item.findUnique({
        where: { id },
    });

    if (!existingItem) {
        throw new Error("Item not found");
    }

    if (existingItem.isArchived) {
        throw new Error("Archived items cannot be updated");
    }

    // Check category only if it is being changed
    if (itemData.categoryId !== undefined) {
        const category = await prisma.category.findUnique({
            where: { id: itemData.categoryId },
        });

        if (!category) {
            throw new Error("Category not found");
        }
    }

    return prisma.item.update({
        where: { id },
        data: itemData,
        include: {
            category: true,
        },
    });
};

// Archive an item
const archiveItem = async (id) => {
    const item = await prisma.item.findUnique({
        where: { id },
    });

    if (!item) {
        throw new Error("Item not found");
    }

    if (item.isArchived) {
        throw new Error("Item is already archived");
    }

    return prisma.item.update({
        where: { id },
        data: { isArchived: true },
    });
};

// Restore an archived item
const restoreItem = async (id) => {
    const item = await prisma.item.findUnique({
        where: { id },
    });

    if (!item) {
        throw new Error("Item not found");
    }

    if (!item.isArchived) {
        throw new Error("Item is not archived");
    }

    return prisma.item.update({
        where: { id },
        data: { isArchived: false },
        include: {
            category: true,
        },
    });
};

module.exports = {
    createItem,
    getItems,
    getItemById,
    updateItem,
    archiveItem,
    restoreItem,
};
