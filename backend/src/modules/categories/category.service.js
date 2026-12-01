
const prisma = require("../../config/database");

// Create a new category
const createCategory = async (name, userId) => {
    const existingCategory = await prisma.category.findUnique({
        where: { name },
    });

    if (existingCategory) {
        throw new Error("Category already exists");
    }

    return prisma.category.create({
        data: {
            name,
            createdById: userId,
        },
    });
};

// Get all categories
const getCategories = async () => {
    return prisma.category.findMany({
        orderBy: {
            name: "asc",
        },
        include: {
            _count: {
                select: {
                    items: true,
                },
            },
        },
    });
};

module.exports = {
    createCategory,
    getCategories,
};
