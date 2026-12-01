
const categoryService = require("./category.service");
const { z } = require("zod");

const createCategorySchema = z.object({
    name: z.string()
        .trim()
        .min(2, "Category name must contain at least 2 characters")
        .max(50, "Category name cannot exceed 50 characters"),
});

// POST /api/categories
const createCategory = async (req, res) => {
    try {
        const validation = createCategorySchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: validation.error.issues[0].message,
            });
        }

        const category = await categoryService.createCategory(
            validation.data.name,
            req.user.userId
        );

        return res.status(201).json({
            success: true,
            message: "Category created successfully",
            data: category,
        });
    } catch (error) {
        if (error.message === "Category already exists") {
            return res.status(409).json({
                success: false,
                message: error.message,
            });
        }

        console.error("Create category error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create category",
        });
    }
};

// GET /api/categories
const getCategories = async (req, res) => {
    try {
        const categories = await categoryService.getCategories();

        return res.status(200).json({
            success: true,
            count: categories.length,
            data: categories,
        });
    } catch (error) {
        console.error("Get categories error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch categories",
        });
    }
};

module.exports = {
    createCategory,
    getCategories,
};
