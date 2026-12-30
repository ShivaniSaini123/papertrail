// POST /api/orders/[reference]/stage
// Moves an order to its next stage and records the change in OrderHistory.
//
// Request body (JSON): { "newStage": "DOCS_CHECKED", "changedBy": "Asha" }

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { REFERENCE_DATE } from "@/lib/config";

// Stages in the only order they may happen. ON_HOLD is handled by a separate endpoint.
const STAGE_SEQUENCE = ["RECEIVED", "DOCS_CHECKED", "SUBMITTED", "ISSUED", "DELIVERED"];

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  const { reference } = await params;

  // 1. Read and validate the request body.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }

  if (typeof body !== "object" || body === null) {
    return errorResponse("Request body must be a JSON object.", 400);
  }

  const { newStage, changedBy } = body as { newStage?: unknown; changedBy?: unknown };

  if (typeof changedBy !== "string" || changedBy.trim() === "") {
    return errorResponse("changedBy is required and cannot be empty.", 400);
  }

  if (newStage === "ON_HOLD") {
    return errorResponse("Orders cannot be put on hold through this endpoint.", 400);
  }

  if (typeof newStage !== "string" || !STAGE_SEQUENCE.includes(newStage)) {
    return errorResponse(`newStage must be one of: ${STAGE_SEQUENCE.join(", ")}.`, 400);
  }

  // 2. Find the order.
  const order = await prisma.order.findUnique({ where: { reference } });
  if (!order) {
    return errorResponse(`Order ${reference} was not found.`, 404);
  }

  // 3. Check the transition against the order's current stage.
  if (order.stage === "ON_HOLD") {
    return errorResponse(`Order ${reference} is on hold. Resume it before changing its stage.`, 409);
  }

  const currentIndex = STAGE_SEQUENCE.indexOf(order.stage);
  if (currentIndex === -1) {
    return errorResponse(`Order ${reference} has an unknown stage "${order.stage}".`, 409);
  }

  const nextStage = STAGE_SEQUENCE[currentIndex + 1];
  if (!nextStage) {
    return errorResponse(`Order ${reference} is already ${order.stage} and cannot move further.`, 409);
  }

  if (newStage !== nextStage) {
    return errorResponse(
      `Cannot move order ${reference} from ${order.stage} to ${newStage}. The next stage is ${nextStage}.`,
      409
    );
  }

  // 4. Save the stage change and its history record together.
  // The update only matches if the stage is still what we checked above, so two
  // requests arriving at the same time cannot both apply the same change.
  const saved = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { reference, stage: order.stage },
      data: { stage: newStage, stageSince: REFERENCE_DATE },
    });

    if (updated.count === 0) {
      return false;
    }

    await tx.orderHistory.create({
      data: {
        orderRef: reference,
        fromStage: order.stage,
        toStage: newStage,
        changedBy: changedBy.trim(),
      },
    });

    return true;
  });

  if (!saved) {
    return errorResponse(`Order ${reference} was changed by another request. Reload and try again.`, 409);
  }

  return NextResponse.json({
    reference,
    fromStage: order.stage,
    toStage: newStage,
    stageSince: REFERENCE_DATE,
  });
}
