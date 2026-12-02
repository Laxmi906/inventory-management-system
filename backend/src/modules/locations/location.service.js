
const prisma = require("../../config/database");

// Create a location
const createLocation = async (locationData) => {
    const existingLocation = await prisma.location.findUnique({
        where: { code: locationData.code },
    });

    if (existingLocation) {
        throw new Error("Location code already exists");
    }

    return prisma.location.create({
        data: {
            name: locationData.name,
            code: locationData.code,
            address: locationData.address || null,
        },
    });
};

// Get locations
const getLocations = async (user) => {
    const where = { isActive: true };

    // Staff can only see their assigned locations
    if (user.role === "STAFF") {
        where.staffAssignments = {
            some: { userId: user.userId },
        };
    }

    return prisma.location.findMany({
        where,
        include: {
            _count: {
                select: { staffAssignments: true },
            },
        },
        orderBy: { name: "asc" },
    });
};

// Assign staff to a location
const assignStaff = async (userId, locationId, assignedById) => {
    const staff = await prisma.user.findUnique({
        where: { id: userId },
    });

    if (!staff || staff.role !== "STAFF" || !staff.isActive) {
        throw new Error("Active staff user not found");
    }

    const location = await prisma.location.findUnique({
        where: { id: locationId },
    });

    if (!location || !location.isActive) {
        throw new Error("Active location not found");
    }

    const existingAssignment = await prisma.userLocation.findUnique({
        where: {
            userId_locationId: {
                userId,
                locationId,
            },
        },
    });

    if (existingAssignment) {
        throw new Error("Staff is already assigned to this location");
    }

    return prisma.userLocation.create({
        data: {
            userId,
            locationId,
            assignedById,
        },
        include: {
            user: {
                select: { id: true, name: true, email: true },
            },
            location: true,
        },
    });
};

// Remove staff assignment
const removeStaffAssignment = async (userId, locationId) => {
    const assignment = await prisma.userLocation.findUnique({
        where: {
            userId_locationId: {
                userId,
                locationId,
            },
        },
    });

    if (!assignment) {
        throw new Error("Staff assignment not found");
    }

    return prisma.userLocation.delete({
        where: {
            userId_locationId: {
                userId,
                locationId,
            },
        },
    });
};

// Get staff assignments
const getAssignments = async () => {
    return prisma.userLocation.findMany({
        include: {
            user: {
                select: { id: true, name: true, email: true },
            },
            location: {
                select: { id: true, name: true, code: true },
            },
            assignedBy: {
                select: { id: true, name: true },
            },
        },
        orderBy: { assignedAt: "desc" },
    });
};

module.exports = {
    createLocation,
    getLocations,
    assignStaff,
    removeStaffAssignment,
    getAssignments,
};
