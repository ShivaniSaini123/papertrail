// POST /api/orders/[reference]/resume
// Request body (JSON): { "changedBy": "Asha" }

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resumeOrder } from "@/lib/holds";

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

  const result = await resumeOrder(prisma, reference, body);
  return NextResponse.json(result.body, { status: result.status });
}
