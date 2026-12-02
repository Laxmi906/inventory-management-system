
const dashboardService = require("./dashboard.service");

const getDashboard = async (req, res) => {
    try {
        const data = await dashboardService.getDashboardData(req.user);

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        console.error("Dashboard error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: "Unable to load dashboard data",
        });
    }
};

module.exports = {
    getDashboard,
};
