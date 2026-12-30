import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

process.loadEnvFile(".env");

const prisma = new PrismaClient({
    adapter: new PrismaBetterSqlite3({
        url: process.env.DATABASE_URL!,
    }),
});

async function main() {
    console.log("Total orders:", await prisma.order.count());
    console.log("History records:", await prisma.orderHistory.count());
}

main().finally(() => prisma.$disconnect());