require("dotenv").config();


require("dotenv").config();

const bcrypt = require("bcryptjs");
const db = require("../src/config/database");

async function main() {
    // Create manager account
    const managerEmail = "manager@inventory.com";
    const managerPassword = "Manager@123";

    const managerHashedPassword = await bcrypt.hash(
        managerPassword,
        12
    );

    const manager = await db.user.upsert({
        where: { email: managerEmail },
        update: {},
        create: {
            name: "System Manager",
            email: managerEmail,
            passwordHash: managerHashedPassword,
            role: "MANAGER",
        },
    });

    // Create staff account
    const staffEmail = "staff@inventory.com";
    const staffPassword = "Staff@123";

    const staffHashedPassword = await bcrypt.hash(
        staffPassword,
        12
    );

    const staff = await db.user.upsert({
        where: { email: staffEmail },
        update: {},
        create: {
            name: "System Staff",
            email: staffEmail,
            passwordHash: staffHashedPassword,
            role: "STAFF",
        },
    });

    console.log("Seed accounts created or already exist:");

    console.log({
        id: manager.id,
        name: manager.name,
        email: manager.email,
        role: manager.role,
    });

    console.log({
        id: staff.id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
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
