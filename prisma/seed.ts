
import { existsSync, readFileSync } from "node:fs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

if (existsSync(".env")) {
    process.loadEnvFile(".env");
}

const url = process.env.DATABASE_URL;

if (!url) {
    throw new Error("DATABASE_URL is missing.");
}

const adapter = new PrismaBetterSqlite3({ url });
const prisma = new PrismaClient({ adapter });

async function main() {
    const orders = JSON.parse(
        readFileSync("data/sample-orders.json", "utf8")
    );

    for (const order of orders) {
        await prisma.order.upsert({
            where: { reference: order.reference },
            create: order,
            update: {},
        });
    }

    console.log(`Seeded ${orders.length} sample orders.`);
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
