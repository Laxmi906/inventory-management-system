
const { PrismaMariaDb } = require("@prisma/adapter-mariadb");
const { PrismaClient } = require("@prisma/client");

const databaseUrl = new URL(process.env.DATABASE_URL);

const isCloudDatabase = databaseUrl.hostname.endsWith(".db.enzonic.com");

const adapter = new PrismaMariaDb({
    host: databaseUrl.hostname,
    port: Number(databaseUrl.port || 3306),
    user: decodeURIComponent(databaseUrl.username),
    password: decodeURIComponent(databaseUrl.password),
    database: databaseUrl.pathname.slice(1),
    connectionLimit: 5,

    // Give the cloud database more time to establish connections.
    connectTimeout: 15000,
    acquireTimeout: 15000,

    // Enzonic requires TLS Server Name Indication.
    ssl: isCloudDatabase
        ? { servername: databaseUrl.hostname }
        : undefined,
});

const prisma = new PrismaClient({ adapter });

module.exports = prisma;
