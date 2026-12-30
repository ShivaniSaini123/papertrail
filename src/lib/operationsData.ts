// Server-side data loading for the operations pages (Orders, Priority queue, Activity).
// Uses the shared Prisma client, so it only runs on the server.
//
// Due date and priority are calculated here with the existing SLA functions,
// never stored. Only the fields the pages need are sent to the browser.

import { prisma } from "@/lib/prisma";
import { REFERENCE_DATE, SLA_WORKING_DAYS, type ServiceType } from "@/lib/config";
import { calculateDueDate, getPriority, type Priority } from "@/lib/dates";
import { toActivityEntries, toHistoryEntries, type ActivityEntry, type HistoryEntry } from "@/lib/history";

// One order as shown on the operations pages.
// service and stage are the database codes (e.g. "POLICE_CERT", "ON_HOLD");
// they are turned into readable labels only when displayed.
export type DashboardOrder = {
  reference: string;
  customerName: string;
  service: string;
  stage: string;
  heldFrom: string | null; // stage to return to when a held order is resumed
  holdReason: string | null; // internal only
  history: HistoryEntry[]; // internal only, newest first
  receivedOn: string; // "YYYY-MM-DD"
  dueDate: string; // "YYYY-MM-DD"
  priority: Priority;
};

// The database stores service as plain text, so check it before using it for the SLA.
function isServiceType(value: string): value is ServiceType {
  return Object.hasOwn(SLA_WORKING_DAYS, value);
}

export async function loadDashboardOrders(): Promise<DashboardOrder[]> {
  const orders = await prisma.order.findMany({
    orderBy: { reference: "asc" },
    include: { history: true }, // internal history for staff only
  });

  return orders.map((order) => {
    if (!isServiceType(order.service)) {
      throw new Error(`Order ${order.reference} has an unknown service "${order.service}".`);
    }

    const dueDate = calculateDueDate(order.receivedOn, order.service);

    return {
      reference: order.reference,
      customerName: order.customerName,
      service: order.service,
      stage: order.stage,
      heldFrom: order.heldFrom,
      holdReason: order.holdReason,
      history: toHistoryEntries(order.history),
      receivedOn: order.receivedOn,
      dueDate,
      priority: getPriority(dueDate, order.stage, REFERENCE_DATE),
    };
  });
}

// The Activity History page shows the most recent changes, newest first.
export const ACTIVITY_LIMIT = 200;

// Reads existing history records only. It never creates or changes any.
export async function loadActivity(): Promise<{ entries: ActivityEntry[]; total: number }> {
  const [rows, total] = await Promise.all([
    prisma.orderHistory.findMany({
      orderBy: [{ changedAt: "desc" }, { id: "desc" }],
      take: ACTIVITY_LIMIT,
      include: { order: { select: { customerName: true } } },
    }),
    prisma.orderHistory.count(),
  ]);

  return {
    entries: toActivityEntries(
      rows.map((row) => ({
        id: row.id,
        orderRef: row.orderRef,
        customerName: row.order.customerName,
        fromStage: row.fromStage,
        toStage: row.toStage,
        changedBy: row.changedBy,
        changedAt: row.changedAt,
        note: row.note,
      }))
    ),
    total,
  };
}
