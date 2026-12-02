require("dotenv").config();
const { authenticate } = require("./middleware/auth.middleware");
const { authorizeRoles } = require("./middleware/role.middleware");
const categoryRoutes = require("./modules/categories/category.routes");
const itemRoutes = require("./modules/items/item.routes");
const locationRoutes = require("./modules/locations/location.routes");
const movementRoutes = require("./modules/movements/movement.routes");
const inventoryToolsRoutes = require("./modules/inventory-tools/inventory-tools.routes");
const dashboardRoutes = require("./modules/dashboard/dashboard.routes");
const alertRoutes = require("./modules/alerts/alert.routes");

const express = require("express");
const cors = require("cors");
const prisma = require("./config/database");

const authRoutes = require("./modules/auth/auth.routes");

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Health check
app.get("/", (req, res) => {
    res.send("Inventory Stock Control API is running!");
});

// Database connection test
app.get("/test-db", async (req, res) => {
    try {
        await prisma.$connect();

        res.json({
            success: true,
            message: "MySQL database connected successfully!",
        });
    } catch (error) {
        console.error("Database connection error:", error);

        res.status(500).json({
            success: false,
            message: "Database connection failed",
        });
    }
});

// Protected route: any logged-in user
app.get("/api/protected", authenticate, (req, res) => {
    res.json({
        success: true,
        message: "You are authenticated!",
        user: req.user,
    });
});

// Manager-only route
app.get(
    "/api/manager",
    authenticate,
    authorizeRoles("MANAGER"),
    (req, res) => {
        res.json({
            success: true,
            message: "Welcome, Manager!",
        });
    }
);

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/locations", locationRoutes);
app.use("/api/movements", movementRoutes);
app.use("/api/inventory-tools", inventoryToolsRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/alerts", alertRoutes);

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
