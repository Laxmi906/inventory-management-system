require("dotenv").config();

const bcrypt = require("bcryptjs");

// Import the shared Prisma connection
const db = require("../src/config/database");

async function main() {
    const managerEmail = "manager@inventory.com";
    const managerPassword = "Manager@123";

    const hashedPassword = await bcrypt.hash(managerPassword, 12);

    const manager = await db.user.upsert({
        where: {
            email: managerEmail,
        },
        update: {},
        create: {
            name: "System Manager",
            email: managerEmail,
            passwordHash: hashedPassword,
            role: "MANAGER",
        },
    });

    console.log("Manager account created or already exists:");
    console.log({
        id: manager.id,
        name: manager.name,
        email: manager.email,
        role: manager.role,
    });
}

main()
    .catch((error) => {
        console.error("Seeding failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await db.$disconnect();
    });
