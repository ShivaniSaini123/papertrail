// Date and SLA helpers for PaperTrail.
//
// All dates are plain "YYYY-MM-DD" strings (date only, no time).
// Internally we convert them to Date objects at midnight UTC and only use
// UTC methods, so the result never changes with the computer's timezone
// or daylight saving time.

import {
  AT_RISK_WORKING_DAYS,
  REFERENCE_DATE,
  SLA_WORKING_DAYS,
  type ServiceType,
} from "./config.ts";

export type Priority = "On track" | "At risk" | "Late" | "Delivered";

// Turns "2027-01-11" into a Date at midnight UTC.
// Throws if the text is not a real calendar date (e.g. "2027-02-30").
export function parseDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(`Invalid date "${value}". Expected YYYY-MM-DD.`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  // Date.UTC silently rolls over bad dates (Feb 30 -> Mar 2), so check it.
  if (formatDate(date) !== value) {
    throw new Error(`Invalid date "${value}". This day does not exist.`);
  }

  return date;
}

// Turns a Date back into "YYYY-MM-DD" (using its UTC parts).
export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Monday to Friday are working days. Saturday (6) and Sunday (0) are not.
export function isWorkingDay(date: Date): boolean {
  const dayOfWeek = date.getUTCDay();
  return dayOfWeek !== 0 && dayOfWeek !== 6;
}

// Moves forward from startDate by the given number of working days.
// The start date itself is never counted: day 1 is the first working day after it.
export function addWorkingDays(startDate: string, workingDays: number): string {
  // Number.isInteger is false for decimals, NaN and Infinity.
  if (!Number.isInteger(workingDays) || workingDays < 0) {
    throw new Error(
      `Invalid working days "${workingDays}". Expected a whole number of 0 or more.`
    );
  }

  const date = parseDate(startDate);
  let counted = 0;

  while (counted < workingDays) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (isWorkingDay(date)) {
      counted++;
    }
  }

  return formatDate(date);
}

// The date an order must be finished by, based on its service SLA.
export function calculateDueDate(receivedDate: string, service: ServiceType): string {
  return addWorkingDays(receivedDate, SLA_WORKING_DAYS[service]);
}

// Decides how urgent an order is.
// "On hold" orders get no special treatment: their SLA keeps running.
export function getPriority(
  dueDate: string,
  stage: string,
  today: string = REFERENCE_DATE
): Priority {
  // Finished orders are never late. Stage values are the database codes.
  if (stage === "DELIVERED") {
    return "Delivered";
  }

  // Validate both dates before comparing them.
  parseDate(dueDate);
  const atRiskLimit = addWorkingDays(today, AT_RISK_WORKING_DAYS);

  // "YYYY-MM-DD" strings sort in date order, so plain comparison works.
  if (dueDate < today) {
    return "Late";
  }
  if (dueDate <= atRiskLimit) {
    return "At risk";
  }
  return "On track";
}
