// Shared Prisma client for the Next.js server.
//
// - "server-only" makes the build fail if a Client Component imports this file,
//   so the database client can never be sent to the browser.
//   Next.js provides this module itself, so no extra package is needed.
// - One client is reused across development hot reloads (see below).

import "server-only";

import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";

function createPrismaClient() {
  // Next.js loads .env automatically, so this is the same DATABASE_URL
  // that prisma.config.ts uses for migrations ("file:./prisma/dev.db").
  // The relative path is resolved from the project root, where Next.js runs.
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Add it to the .env file.");
  }

  const adapter = new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}

// In development, Next.js re-runs this file on every hot reload.
// Keeping the client on globalThis stops a new database connection
// from being opened each time.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
