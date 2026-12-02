
const { z } = require("zod");
const locationService = require("./location.service");

const locationSchema = z.object({
    name: z.string().trim().min(2).max(100),
    code: z.string().trim().min(2).max(20)
        .transform((value) => value.toUpperCase()),
    address: z.string().trim().max(500).optional(),
});

const assignmentSchema = z.object({
    userId: z.coerce.number().int().positive(),
    locationId: z.coerce.number().int().positive(),
});

const handleError = (res, error) => {
    const messages = [
        "Location code already exists",
        "Active staff user not found",
        "Active location not found",
        "Staff is already assigned to this location",
        "Staff assignment not found",
    ];

    if (messages.includes(error.message)) {
        const status = error.message.includes("already exists") ||
            error.message.includes("already assigned") ? 409 :
            error.message.includes("not found") ? 404 : 400;

        return res.status(status).json({
            success: false,
            message: error.message,
        });
    }

    console.error(error);

    return res.status(500).json({
        success: false,
        message: "Internal server error",
    });
};

// POST /api/locations
const createLocation = async (req, res) => {
    try {
        const validation = locationSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid location data",
                errors: validation.error.flatten(),
            });
        }

        const location = await locationService.createLocation(
            validation.data
        );

        return res.status(201).json({
            success: true,
            message: "Location created successfully",
            data: location,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

// GET /api/locations
const getLocations = async (req, res) => {
    try {
        const locations = await locationService.getLocations(req.user);

        return res.status(200).json({
            success: true,
            count: locations.length,
            data: locations,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

// POST /api/locations/assign
const assignStaff = async (req, res) => {
    try {
        const validation = assignmentSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid assignment data",
                errors: validation.error.flatten(),
            });
        }

        const assignment = await locationService.assignStaff(
            validation.data.userId,
            validation.data.locationId,
            req.user.userId
        );

        return res.status(201).json({
            success: true,
            message: "Staff assigned successfully",
            data: assignment,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

// DELETE /api/locations/assign
const removeStaffAssignment = async (req, res) => {
    try {
        const validation = assignmentSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid assignment data",
            });
        }

        await locationService.removeStaffAssignment(
            validation.data.userId,
            validation.data.locationId
        );

        return res.status(200).json({
            success: true,
            message: "Staff assignment removed successfully",
        });
    } catch (error) {
        return handleError(res, error);
    }
};

// GET /api/locations/assignments
const getAssignments = async (req, res) => {
    try {
        const assignments = await locationService.getAssignments();

        return res.status(200).json({
            success: true,
            count: assignments.length,
            data: assignments,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

module.exports = {
    createLocation,
    getLocations,
    assignStaff,
    removeStaffAssignment,
    getAssignments,
};
