// Tests for hold and resume, run against a temporary COPY of prisma/dev.db.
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
import { holdOrder, resumeOrder } from "./holds.ts";
import { calculateDueDate } from "./dates.ts";
import { REFERENCE_DATE, type ServiceType } from "./config.ts";

const tempDir = mkdtempSync(path.join(tmpdir(), "papertrail-test-"));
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
});

after(async () => {
  await prisma.$disconnect();
  rmSync(tempDir, { recursive: true, force: true });
});

function getOrder(reference: string) {
  return prisma.order.findUniqueOrThrow({ where: { reference } });
}

function getHistory(reference: string) {
  return prisma.orderHistory.findMany({ where: { orderRef: reference }, orderBy: { id: "asc" } });
}

describe("holdOrder", () => {
  test("puts an order on hold, saves heldFrom and reason, and records history", async () => {
    const result = await holdOrder(prisma, "PT-1003", {
      reason: "  Missing passport copy  ",
      changedBy: "  Asha  ",
    });

    assert.equal(result.status, 200);
    const order = await getOrder("PT-1003");
    assert.equal(order.stage, "ON_HOLD");
    assert.equal(order.heldFrom, "RECEIVED");
    assert.equal(order.holdReason, "Missing passport copy");
    assert.equal(order.stageSince, REFERENCE_DATE);

    const history = await getHistory("PT-1003");
    assert.equal(history.length, 1);
    assert.equal(history[0].fromStage, "RECEIVED");
    assert.equal(history[0].toStage, "ON_HOLD");
    assert.equal(history[0].note, "Missing passport copy");
    assert.equal(history[0].changedBy, "Asha");
  });

  test("does not change the SLA due date", async () => {
    const original = await getOrder("PT-1006");
    const dueBefore = calculateDueDate(original.receivedOn, original.service as ServiceType);

    await holdOrder(prisma, "PT-1006", { reason: "Waiting for customer", changedBy: "Asha" });
    const held = await getOrder("PT-1006");
    assert.equal(calculateDueDate(held.receivedOn, held.service as ServiceType), dueBefore);

    await resumeOrder(prisma, "PT-1006", { changedBy: "Asha" });
    const resumed = await getOrder("PT-1006");
    assert.equal(calculateDueDate(resumed.receivedOn, resumed.service as ServiceType), dueBefore);
    assert.equal(resumed.receivedOn, original.receivedOn);
  });

  test("rejects an order that is already on hold", async () => {
    const result = await holdOrder(prisma, "PT-1004", { reason: "Again", changedBy: "Asha" });
    assert.equal(result.status, 409);
    assert.equal((await getOrder("PT-1004")).holdReason, "Passport scan unreadable");
  });

  test("rejects a delivered order", async () => {
    const result = await holdOrder(prisma, "PT-1005", { reason: "Late question", changedBy: "Asha" });
    assert.equal(result.status, 409);
    assert.equal((await getOrder("PT-1005")).stage, "DELIVERED");
  });

  test("rejects a missing order", async () => {
    const result = await holdOrder(prisma, "PT-9999", { reason: "x", changedBy: "Asha" });
    assert.equal(result.status, 404);
  });

  test("rejects missing or blank reason and changedBy without changing anything", async () => {
    const inputs = [
      { changedBy: "Asha" },
      { reason: "   ", changedBy: "Asha" },
      { reason: "Valid reason" },
      { reason: "Valid reason", changedBy: "   " },
      { reason: 42, changedBy: "Asha" },
      null,
      ["not", "an", "object"],
    ];

    for (const input of inputs) {
      const result = await holdOrder(prisma, "PT-1008", input);
      assert.equal(result.status, 400, `expected 400 for ${JSON.stringify(input)}`);
    }

    assert.equal((await getOrder("PT-1008")).stage, "RECEIVED");
    assert.equal((await getHistory("PT-1008")).length, 0);
  });

  test("only one of two simultaneous holds succeeds", async () => {
    const results = await Promise.all([
      holdOrder(prisma, "PT-1007", { reason: "First", changedBy: "Asha" }),
      holdOrder(prisma, "PT-1007", { reason: "Second", changedBy: "Ben" }),
    ]);

    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await getHistory("PT-1007")).length, 1);
  });
});

describe("resumeOrder", () => {
  test("restores the previous stage, clears hold fields and records history", async () => {
    await holdOrder(prisma, "PT-1002", { reason: "Unclear signature", changedBy: "Asha" });

    const result = await resumeOrder(prisma, "PT-1002", { changedBy: "  Ben  " });

    assert.equal(result.status, 200);
    const order = await getOrder("PT-1002");
    assert.equal(order.stage, "DOCS_CHECKED");
    assert.equal(order.heldFrom, null);
    assert.equal(order.holdReason, null);
    assert.equal(order.stageSince, REFERENCE_DATE);

    const history = await getHistory("PT-1002");
    assert.equal(history.length, 2);
    assert.equal(history[1].fromStage, "ON_HOLD");
    assert.equal(history[1].toStage, "DOCS_CHECKED");
    assert.equal(history[1].note, "Unclear signature");
    assert.equal(history[1].changedBy, "Ben");
  });

  test("resumes legacy PT-1009, which has no hold reason", async () => {
    const result = await resumeOrder(prisma, "PT-1009", { changedBy: "Asha" });

    assert.equal(result.status, 200);
    const order = await getOrder("PT-1009");
    assert.equal(order.stage, "DOCS_CHECKED");
    assert.equal(order.heldFrom, null);
    assert.equal(order.holdReason, null);

    const history = await getHistory("PT-1009");
    assert.equal(history.length, 1);
    assert.equal(history[0].note, null);
  });

  test("keeps an imported hold reason in history when resuming (PT-1004)", async () => {
    const result = await resumeOrder(prisma, "PT-1004", { changedBy: "Asha" });

    assert.equal(result.status, 200);
    assert.equal((await getOrder("PT-1004")).stage, "RECEIVED");
    const history = await getHistory("PT-1004");
    assert.equal(history[0].note, "Passport scan unreadable");
  });

  test("rejects an order that is not on hold", async () => {
    const result = await resumeOrder(prisma, "PT-1001", { changedBy: "Asha" });
    assert.equal(result.status, 409);
    assert.equal((await getOrder("PT-1001")).stage, "SUBMITTED");
  });

  test("rejects a held order with no heldFrom", async () => {
    await prisma.order.update({
      where: { reference: "PT-1011" },
      data: { stage: "ON_HOLD", heldFrom: null },
    });

    const result = await resumeOrder(prisma, "PT-1011", { changedBy: "Asha" });
    assert.equal(result.status, 409);
    assert.equal((await getOrder("PT-1011")).stage, "ON_HOLD");
  });

  test("rejects a missing order and a blank changedBy", async () => {
    assert.equal((await resumeOrder(prisma, "PT-9999", { changedBy: "Asha" })).status, 404);
    assert.equal((await resumeOrder(prisma, "PT-1003", { changedBy: "  " })).status, 400);
    assert.equal((await resumeOrder(prisma, "PT-1003", {})).status, 400);
  });

  test("only one of two simultaneous resumes succeeds", async () => {
    await holdOrder(prisma, "PT-1012", { reason: "Check address", changedBy: "Asha" });

    const results = await Promise.all([
      resumeOrder(prisma, "PT-1012", { changedBy: "Asha" }),
      resumeOrder(prisma, "PT-1012", { changedBy: "Ben" }),
    ]);

    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await getOrder("PT-1012")).stage, "DOCS_CHECKED");
    assert.equal((await getHistory("PT-1012")).length, 2); // one hold + one resume
  });
});
