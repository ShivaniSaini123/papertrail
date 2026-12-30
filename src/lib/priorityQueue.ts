// Operations priority queue: which open orders staff should work on first.
//
// Ranking (a plain sort, so the same data always gives the same order):
//   1. Priority group: Late, then At risk, then On track.
//   2. Earlier SLA due date first (most overdue / soonest due).
//   3. Stage: On hold first (blocked, and its SLA keeps running), then the
//      earliest stage first, because it has the most work left
//      (Received, Documents checked, Submitted, Issued).
//   4. Older received date first (has waited longest).
//   5. Order reference A-Z, so full ties are still ordered the same way every time.
// Delivered orders are excluded. Plain TypeScript, so it can be tested with node --test.

import { isWorkingDay, parseDate, type Priority } from "./dates.ts";

export const QUEUE_SIZE = 10;

export type QueueInput = {
  reference: string;
  stage: string;
  priority: Priority;
  dueDate: string; // "YYYY-MM-DD"
  receivedOn: string; // "YYYY-MM-DD"
};

export type QueueEntry = {
  rank: number;
  reference: string;
  reason: string;
};

const PRIORITY_ORDER: Record<string, number> = { Late: 0, "At risk": 1, "On track": 2 };
const STAGE_ORDER: Record<string, number> = {
  ON_HOLD: 0,
  RECEIVED: 1,
  DOCS_CHECKED: 2,
  SUBMITTED: 3,
  ISSUED: 4,
};
const UNKNOWN = 99; // unknown values sort last

// Working days after `start`, up to and including `end` (0 if end is not after start).
export function workingDaysBetween(start: string, end: string): number {
  const date = parseDate(start);
  const endDate = parseDate(end);
  let count = 0;

  while (date < endDate) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (isWorkingDay(date)) {
      count++;
    }
  }

  return count;
}

// Sort comparison for the queue. Negative means `a` should be worked on first.
// "YYYY-MM-DD" strings sort in date order, so localeCompare works for dates.
export function compareForQueue(a: QueueInput, b: QueueInput): number {
  return (
    (PRIORITY_ORDER[a.priority] ?? UNKNOWN) - (PRIORITY_ORDER[b.priority] ?? UNKNOWN) ||
    a.dueDate.localeCompare(b.dueDate) ||
    (STAGE_ORDER[a.stage] ?? UNKNOWN) - (STAGE_ORDER[b.stage] ?? UNKNOWN) ||
    a.receivedOn.localeCompare(b.receivedOn) ||
    a.reference.localeCompare(b.reference)
  );
}

function shortDate(value: string): string {
  return parseDate(value).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// A short, human-readable explanation of why the order is in the queue.
export function explainPriority(order: QueueInput, today: string): string {
  const due = shortDate(order.dueDate);
  let reason: string;

  if (order.priority === "Late") {
    const overdue = workingDaysBetween(order.dueDate, today);
    reason = overdue > 0
      ? `Late: ${plural(overdue, "working day")} overdue (due ${due})`
      : `Late: was due ${due}`;
  } else if (order.priority === "At risk") {
    const left = workingDaysBetween(today, order.dueDate);
    reason = left === 0
      ? `At risk: due today (${due})`
      : `At risk: due in ${plural(left, "working day")} (${due})`;
  } else {
    reason = `On track: due ${due} (${plural(workingDaysBetween(today, order.dueDate), "working day")} left)`;
  }

  if (order.stage === "ON_HOLD") {
    reason += " · On hold: needs unblocking, SLA still running";
  }

  return reason;
}

// Ranks the open orders and returns the top `size` with a reason for each.
export function buildPriorityQueue(
  orders: QueueInput[],
  today: string,
  size: number = QUEUE_SIZE
): QueueEntry[] {
  return orders
    .filter((order) => order.stage !== "DELIVERED" && order.priority !== "Delivered")
    .sort(compareForQueue)
    .slice(0, size)
    .map((order, index) => ({
      rank: index + 1,
      reference: order.reference,
      reason: explainPriority(order, today),
    }));
}
