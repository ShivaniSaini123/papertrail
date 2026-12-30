// POST /api/orders/[reference]/hold
// Request body (JSON): { "reason": "Passport scan unreadable", "changedBy": "Asha" }

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { holdOrder } from "@/lib/holds";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  const { reference } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const result = await holdOrder(prisma, reference, body);
  return NextResponse.json(result.body, { status: result.status });
}
