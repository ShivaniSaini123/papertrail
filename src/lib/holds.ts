// Hold and resume logic for orders.
//
// Kept separate from the route handlers so it can be tested against a copy of
// the database without starting Next.js. Each function returns the HTTP status
// and JSON body for the response.
//
// Holding or resuming never touches receivedOn or service, so the SLA due date
// keeps running exactly as before (it is not paused or reset).

import type { PrismaClient } from "../generated/prisma/client.ts";
import { REFERENCE_DATE } from "./config.ts";

type ActionResult = { status: number; body: Record<string, unknown> };

function fail(status: number, error: string): ActionResult {
  return { status, body: { error } };
}

// Returns the trimmed text, or null if the value is missing or blank.
function cleanText(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  return value.trim();
}

function readFields(input: unknown): Record<string, unknown> | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return null;
  }
  return input as Record<string, unknown>;
}

export async function holdOrder(
  prisma: PrismaClient,
  reference: string,
  input: unknown
): Promise<ActionResult> {
  const fields = readFields(input);
  if (!fields) {
    return fail(400, "Request body must be a JSON object.");
  }

  const reason = cleanText(fields.reason);
  if (!reason) {
    return fail(400, "reason is required and cannot be empty.");
  }

  const changedBy = cleanText(fields.changedBy);
  if (!changedBy) {
    return fail(400, "changedBy is required and cannot be empty.");
  }

  const order = await prisma.order.findUnique({ where: { reference } });
  if (!order) {
    return fail(404, `Order ${reference} was not found.`);
  }
  if (order.stage === "ON_HOLD") {
    return fail(409, `Order ${reference} is already on hold.`);
  }
  if (order.stage === "DELIVERED") {
    return fail(409, `Order ${reference} is delivered and cannot be put on hold.`);
  }

  const saved = await prisma.$transaction(async (tx) => {
    // Only matches if the stage has not changed since we read it above.
    const updated = await tx.order.updateMany({
      where: { reference, stage: order.stage },
      data: {
        stage: "ON_HOLD",
        heldFrom: order.stage,
        holdReason: reason,
        stageSince: REFERENCE_DATE,
      },
    });
    if (updated.count === 0) {
      return false;
    }

    await tx.orderHistory.create({
      data: {
        orderRef: reference,
        fromStage: order.stage,
        toStage: "ON_HOLD",
        note: reason,
        changedBy,
      },
    });
    return true;
  });

  if (!saved) {
    return fail(409, `Order ${reference} was changed by another request. Reload and try again.`);
  }

  return {
    status: 200,
    body: {
      reference,
      fromStage: order.stage,
      toStage: "ON_HOLD",
      holdReason: reason,
      stageSince: REFERENCE_DATE,
    },
  };
}

export async function resumeOrder(
  prisma: PrismaClient,
  reference: string,
  input: unknown
): Promise<ActionResult> {
  const fields = readFields(input);
  if (!fields) {
    return fail(400, "Request body must be a JSON object.");
  }

  const changedBy = cleanText(fields.changedBy);
  if (!changedBy) {
    return fail(400, "changedBy is required and cannot be empty.");
  }

  const order = await prisma.order.findUnique({ where: { reference } });
  if (!order) {
    return fail(404, `Order ${reference} was not found.`);
  }
  if (order.stage !== "ON_HOLD") {
    return fail(409, `Order ${reference} is not on hold.`);
  }

  const resumeTo = order.heldFrom;
  if (!resumeTo) {
    return fail(409, `Order ${reference} has no previous stage recorded, so it cannot be resumed.`);
  }

  const saved = await prisma.$transaction(async (tx) => {
    // Only matches if the order is still held from the same stage we read above.
    const updated = await tx.order.updateMany({
      where: { reference, stage: "ON_HOLD", heldFrom: resumeTo },
      data: {
        stage: resumeTo,
        heldFrom: null,
        holdReason: null,
        stageSince: REFERENCE_DATE,
      },
    });
    if (updated.count === 0) {
      return false;
    }

    await tx.orderHistory.create({
      data: {
        orderRef: reference,
        fromStage: "ON_HOLD",
        toStage: resumeTo,
        // Keep the reason being cleared, so it is not lost (null for legacy PT-1009).
        note: order.holdReason,
        changedBy,
      },
    });
    return true;
  });

  if (!saved) {
    return fail(409, `Order ${reference} was changed by another request. Reload and try again.`);
  }

  return {
    status: 200,
    body: {
      reference,
      fromStage: "ON_HOLD",
      toStage: resumeTo,
      stageSince: REFERENCE_DATE,
    },
  };
}
