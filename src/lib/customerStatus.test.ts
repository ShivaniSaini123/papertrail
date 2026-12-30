// Tests for the customer status lookup, run against a temporary COPY of prisma/dev.db.
// The real database is never modified. Requires the migration to have been applied.
//
// Run with: npm test

import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client.ts";
import {
  MISSING_FIELDS_MESSAGE,
  NOT_FOUND_MESSAGE,
  lookupCustomerOrder,
} from "./customerStatus.ts";

const tempDir = mkdtempSync(path.join(tmpdir(), "papertrail-status-test-"));
const dbFile = path.join(tempDir, "test.db");
copyFileSync("prisma/dev.db", dbFile);

const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: `file:${dbFile}` }),
});

before(async () => {
  // Start from the original sample data, whatever the dev database contains now.
  const sampleOrders = JSON.parse(readFileSync("data/sample-orders.json", "utf8"));
  await prisma.orderHistory.deleteMany();
  await prisma.order.deleteMany();
  await prisma.order.createMany({ data: sampleOrders });

  // Internal history that must never reach a customer.
  await prisma.orderHistory.create({
    data: {
      orderRef: "PT-1004",
      fromStage: "RECEIVED",
      toStage: "ON_HOLD",
      note: "INTERNAL: customer sent wrong passport",
      changedBy: "Staff Member Asha",
    },
  });
});

after(async () => {
  await prisma.$disconnect();
  rmSync(tempDir, { recursive: true, force: true });
});

describe("valid lookups", () => {
  test("returns the status, stage and dates for a matching reference and email", async () => {
    const result = await lookupCustomerOrder(prisma, "PT-1001", "asha.menon@example.com");

    assert.deepEqual(result, {
      ok: true,
      order: {
        reference: "PT-1001",
        service: "Police Certificate",
        status: "In progress",
        stage: "Submitted",
        message: "Your application has been submitted to the issuing authority.",
        receivedOn: "December 24, 2026",
        estimatedDueDate: "January 7, 2027",
      },
    });
  });

  test("ignores spaces and capitals in the email and reference (PT-1003)", async () => {
    // Stored email is "Mei.Tanaka@Example.com " (capitals and a trailing space).
    const result = await lookupCustomerOrder(prisma, "  pt-1003 ", "  MEI.TANAKA@example.COM ");

    assert.equal(result.ok, true);
    assert.equal(result.ok && result.order.reference, "PT-1003");
    assert.equal(result.ok && result.order.stage, "Received");
  });

  test("shows delivered orders as Delivered", async () => {
    const result = await lookupCustomerOrder(prisma, "PT-1005", "sara.haddad@example.com");
    assert.equal(result.ok && result.order.status, "Delivered");
  });

  test("shows a held order without a reason as On hold at its previous stage (PT-1009)", async () => {
    const result = await lookupCustomerOrder(prisma, "PT-1009", "owen.clarke@example.com");
    assert.equal(result.ok && result.order.status, "On hold");
    assert.equal(result.ok && result.order.stage, "Documents checked");
  });
});

describe("invalid lookups", () => {
  test("rejects a real reference with the wrong email", async () => {
    // PT-1001 belongs to Asha; this is another customer's email.
    const result = await lookupCustomerOrder(prisma, "PT-1001", "priya.nair@example.com");
    assert.deepEqual(result, { ok: false, error: NOT_FOUND_MESSAGE });
  });

  test("rejects an unknown reference with the same message as a wrong email", async () => {
    const result = await lookupCustomerOrder(prisma, "PT-9999", "asha.menon@example.com");
    assert.deepEqual(result, { ok: false, error: NOT_FOUND_MESSAGE });
  });

  test("asks for both fields when one is missing or blank", async () => {
    for (const [reference, email] of [
      ["", "asha.menon@example.com"],
      ["PT-1001", "   "],
      [undefined, undefined],
      [null, 42],
    ]) {
      const result = await lookupCustomerOrder(prisma, reference, email);
      assert.deepEqual(result, { ok: false, error: MISSING_FIELDS_MESSAGE });
    }
  });
});

describe("privacy", () => {
  test("never returns hold reasons, history notes, staff names or emails", async () => {
    // PT-1004 is on hold with reason "Passport scan unreadable" and has internal history.
    const result = await lookupCustomerOrder(prisma, "PT-1004", "lucas.pereira@example.com");
    assert.equal(result.ok, true);

    const returned = JSON.stringify(result);
    for (const secret of [
      "Passport scan unreadable",
      "INTERNAL",
      "Staff Member Asha",
      "lucas.pereira@example.com",
      "Lucas Pereira",
    ]) {
      assert.equal(returned.includes(secret), false, `response must not contain "${secret}"`);
    }
  });

  test("returns only the public status fields", async () => {
    const result = await lookupCustomerOrder(prisma, "PT-1004", "lucas.pereira@example.com");

    assert.ok(result.ok);
    assert.deepEqual(Object.keys(result.order).sort(), [
      "estimatedDueDate",
      "message",
      "receivedOn",
      "reference",
      "service",
      "stage",
      "status",
    ]);
  });

  test("a shared email only shows the order whose reference was entered (PT-1007 / PT-1008)", async () => {
    const result = await lookupCustomerOrder(prisma, "PT-1008", "priya.nair@example.com");

    assert.ok(result.ok);
    assert.equal(result.order.reference, "PT-1008");
    assert.equal(JSON.stringify(result).includes("PT-1007"), false);
  });
});
