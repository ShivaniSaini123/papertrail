// Helpers for showing order history on the internal operations dashboard.
// Plain TypeScript with no React, so it can be unit tested with node --test.
// History is internal only: the customer status page never uses this file.

export type HistoryEntry = {
  id: number;
  fromStage: string;
  toStage: string;
  changedBy: string;
  changedAt: string; // ISO timestamp, e.g. "2027-01-11T09:30:00.000Z"
  note: string | null;
};

type HistoryRow = Omit<HistoryEntry, "changedAt"> & { changedAt: Date };

// One entry in the global Activity History: a history entry plus its order.
export type ActivityEntry = HistoryEntry & { orderRef: string; customerName: string };

// Converts database rows into plain entries, newest first.
// Entries with the same timestamp are ordered by id (the later insert first).
export function toHistoryEntries(rows: HistoryRow[]): HistoryEntry[] {
  return [...rows]
    .sort((a, b) => b.changedAt.getTime() - a.changedAt.getTime() || b.id - a.id)
    .map((row) => ({
      id: row.id,
      fromStage: row.fromStage,
      toStage: row.toStage,
      changedBy: row.changedBy,
      changedAt: row.changedAt.toISOString(),
      note: row.note,
    }));
}

// Same as toHistoryEntries (newest first), but keeps which order each entry belongs to.
export function toActivityEntries(
  rows: (HistoryRow & { orderRef: string; customerName: string })[]
): ActivityEntry[] {
  const orderById = new Map(rows.map((row) => [row.id, row]));
  return toHistoryEntries(rows).map((entry) => {
    const row = orderById.get(entry.id)!;
    return { ...entry, orderRef: row.orderRef, customerName: row.customerName };
  });
}

// A short name for what happened in an entry.
export function describeHistoryAction(
  entry: Pick<HistoryEntry, "fromStage" | "toStage">
): "Put on hold" | "Resumed" | "Stage advanced" {
  if (entry.toStage === "ON_HOLD") {
    return "Put on hold";
  }
  if (entry.fromStage === "ON_HOLD") {
    return "Resumed";
  }
  return "Stage advanced";
}

// The note line for an entry, or null if there is nothing to show.
// Holds store the reason; resumes store the reason that was cleared.
export function describeHistoryNote(
  entry: Pick<HistoryEntry, "fromStage" | "toStage" | "note">
): string | null {
  if (!entry.note) {
    return null;
  }
  if (entry.toStage === "ON_HOLD") {
    return `Hold reason: ${entry.note}`;
  }
  if (entry.fromStage === "ON_HOLD") {
    return `Hold reason (cleared on resume): ${entry.note}`;
  }
  return `Note: ${entry.note}`;
}

// "Jan 11, 2027, 9:30 AM". Uses the viewer's timezone unless one is given.
export function formatHistoryTime(isoTimestamp: string, timeZone?: string): string {
  return new Date(isoTimestamp).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
}
