// Customer order lookup for the public status page.
//
// Privacy rules:
// - The customer must give both the reference and the email on the order.
// - Only the fields needed for the status page are read from the database.
// - Hold reasons, history, staff names, emails and other customers' data are
//   never returned.
// - A wrong email and an unknown reference get the same message, so the page
//   cannot be used to discover which references exist.

import type { PrismaClient } from "../generated/prisma/client.ts";
import { SLA_WORKING_DAYS, type ServiceType } from "./config.ts";
import { calculateDueDate, parseDate } from "./dates.ts";

export type CustomerOrderStatus = {
  reference: string;
  service: string; // e.g. "Police Certificate"
  status: "In progress" | "On hold" | "Delivered";
  stage: string; // e.g. "Documents checked"
  message: string; // short explanation for the customer
  receivedOn: string; // e.g. "December 24, 2026"
  estimatedDueDate: string; // e.g. "January 7, 2027"
};

export type LookupResult =
  | { ok: true; order: CustomerOrderStatus }
  | { ok: false; error: string };

export const MISSING_FIELDS_MESSAGE = "Please enter both your order reference and email address.";
export const NOT_FOUND_MESSAGE =
  "We couldn't find an order with that reference and email address. Please check both and try again. The reference is on your order confirmation, for example PT-1001.";

const serviceLabels: Record<string, string> = {
  POLICE_CERT: "Police Certificate",
  APOSTILLE: "Apostille",
  FINGERPRINT: "Fingerprint",
};

const stageDetails: Record<string, { label: string; message: string }> = {
  RECEIVED: {
    label: "Received",
    message: "We have received your order and will check your documents next.",
  },
  DOCS_CHECKED: {
    label: "Documents checked",
    message: "Your documents have been checked and are being prepared for submission.",
  },
  SUBMITTED: {
    label: "Submitted",
    message: "Your application has been submitted to the issuing authority.",
  },
  ISSUED: {
    label: "Issued",
    message: "Your document has been issued and is being prepared for delivery.",
  },
  DELIVERED: {
    label: "Delivered",
    message: "Your document has been delivered. Thank you for using PaperTrail.",
  },
};

const ON_HOLD_MESSAGE =
  "Your order is temporarily paused. Our team is working on it and will contact you if we need anything from you.";

// Used for comparing emails only. The stored email is never changed.
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// "2026-12-24" -> "December 24, 2026" (formatted in UTC so the day never shifts).
function formatCustomerDate(value: string): string {
  return parseDate(value).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export async function lookupCustomerOrder(
  prisma: PrismaClient,
  referenceInput: unknown,
  emailInput: unknown
): Promise<LookupResult> {
  const reference = typeof referenceInput === "string" ? referenceInput.trim().toUpperCase() : "";
  const email = typeof emailInput === "string" ? normalizeEmail(emailInput) : "";

  if (!reference || !email) {
    return { ok: false, error: MISSING_FIELDS_MESSAGE };
  }

  // Read only what the status page needs: no hold reason, history or names.
  const order = await prisma.order.findUnique({
    where: { reference },
    select: {
      reference: true,
      email: true,
      service: true,
      stage: true,
      heldFrom: true,
      receivedOn: true,
    },
  });

  if (!order || normalizeEmail(order.email) !== email) {
    return { ok: false, error: NOT_FOUND_MESSAGE };
  }

  if (!Object.hasOwn(SLA_WORKING_DAYS, order.service)) {
    throw new Error(`Order ${order.reference} has an unknown service "${order.service}".`);
  }

  const isOnHold = order.stage === "ON_HOLD";
  // While on hold, show the stage the order was paused at (if known).
  const stageCode = isOnHold ? order.heldFrom ?? "" : order.stage;
  const details = stageDetails[stageCode];

  let status: CustomerOrderStatus["status"] = "In progress";
  if (isOnHold) {
    status = "On hold";
  } else if (order.stage === "DELIVERED") {
    status = "Delivered";
  }

  return {
    ok: true,
    order: {
      reference: order.reference,
      service: serviceLabels[order.service],
      status,
      stage: details?.label ?? (isOnHold ? "On hold" : "In progress"),
      message: isOnHold ? ON_HOLD_MESSAGE : details?.message ?? "Your order is being processed.",
      receivedOn: formatCustomerDate(order.receivedOn),
      estimatedDueDate: formatCustomerDate(
        calculateDueDate(order.receivedOn, order.service as ServiceType)
      ),
    },
  };
}
