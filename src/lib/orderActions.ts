// Helpers for the dashboard's order actions (next stage, hold, resume).
// Plain TypeScript with no React, so it can be unit tested with node --test.

// Same order as the stage API. ON_HOLD is not part of the sequence.
export const STAGE_SEQUENCE = ["RECEIVED", "DOCS_CHECKED", "SUBMITTED", "ISSUED", "DELIVERED"];

// The stage an order can move to next, or null if it cannot move
// (delivered, on hold or an unknown stage).
export function getNextStage(stage: string): string | null {
  const index = STAGE_SEQUENCE.indexOf(stage);
  if (index === -1) {
    return null;
  }
  return STAGE_SEQUENCE[index + 1] ?? null;
}

// Delivered and already-held orders cannot be put on hold.
export function canHold(stage: string): boolean {
  return stage !== "ON_HOLD" && stage !== "DELIVERED";
}

// Only held orders with a saved previous stage can be resumed.
export function canResume(stage: string, heldFrom: string | null): boolean {
  return stage === "ON_HOLD" && Boolean(heldFrom);
}

export type ActionOutcome =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string };

// Sends a POST request to one of the order APIs and turns the response into
// either the returned data or a readable error message.
// fetchFn can be replaced in tests; the app always uses the browser's fetch.
export async function sendOrderAction(
  url: string,
  body: Record<string, string>,
  fetchFn: typeof fetch = (input, init) => fetch(input, init)
): Promise<ActionOutcome> {
  let response: Response;
  try {
    response = await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: "Could not reach the server. Please try again." };
  }

  let data: Record<string, unknown> = {};
  try {
    data = await response.json();
  } catch {
    // Not JSON (e.g. a server crash page). Fall back to the status code below.
  }

  if (!response.ok) {
    const error =
      typeof data.error === "string" ? data.error : `Request failed (HTTP ${response.status}).`;
    return { ok: false, error };
  }

  return { ok: true, data };
}
