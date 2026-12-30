// Display labels shared by the operations pages (dashboard, activity, queue).
// Plain TypeScript with no React, so it can be unit tested with node --test.
// The customer status page keeps its own customer-facing wording in customerStatus.ts.

import { REFERENCE_DATE } from "./config.ts";
import { parseDate } from "./dates.ts";

export const serviceLabels: Record<string, string> = {
  POLICE_CERT: "Police Certificate",
  APOSTILLE: "Apostille",
  FINGERPRINT: "Fingerprint",
};

export const stageLabels: Record<string, string> = {
  RECEIVED: "Received",
  DOCS_CHECKED: "Documents checked",
  SUBMITTED: "Submitted",
  ISSUED: "Issued",
  DELIVERED: "Delivered",
  ON_HOLD: "On hold",
};

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2027-01-18" -> "Jan 18, 2027". Works on the text directly, so no timezone is involved.
export function formatDisplayDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${monthNames[Number(month) - 1]} ${day}, ${year}`;
}

// Header labels for the configured business date, e.g.
// { long: "Monday, January 11, 2027", short: "Jan 11, 2027" }.
// parseDate gives midnight UTC, so format in UTC to keep the same day.
export function getTodayLabels(today: string = REFERENCE_DATE): { long: string; short: string } {
  const date = parseDate(today);
  return {
    long: date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }),
    short: date.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    }),
  };
}
