// Central settings for PaperTrail.
// Change values here instead of hardcoding them across the app.

// The "today" used by the app, in YYYY-MM-DD format.
// Fixed so the assignment data always shows the same results.
export const REFERENCE_DATE = "2027-01-11";

// How many working days (Mon-Fri) each service is allowed to take.
export const SLA_WORKING_DAYS = {
  POLICE_CERT: 10,
  APOSTILLE: 7,
  FINGERPRINT: 3,
} as const;

// "POLICE_CERT" | "APOSTILLE" | "FINGERPRINT"
export type ServiceType = keyof typeof SLA_WORKING_DAYS;

// An order is "At risk" if it is due today or within this many working days.
export const AT_RISK_WORKING_DAYS = 2;
