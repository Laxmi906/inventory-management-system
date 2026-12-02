const alertService = require("./alert.service");

const getAlerts = async (req, res) => {
    try {
        const data = await alertService.getAlertCycles();

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        console.error("Get alerts error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Unable to load alerts",
        });
    }
};

const dismissAlert = async (req, res) => {
    try {
        const cycleId = Number(req.params.id);

        if (!Number.isInteger(cycleId) || cycleId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid alert cycle ID",
            });
        }

        const data = await alertService.dismissAlertCycle(
            cycleId,
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            message: "Alert dismissed successfully",
            data,
        });
    } catch (error) {
        console.error("Dismiss alert error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Unable to dismiss alert",
        });
    }
};

module.exports = {
    getAlerts,
    dismissAlert,
};