// Run with: npm test

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { canHold, canResume, getNextStage, sendOrderAction } from "./orderActions.ts";

describe("getNextStage", () => {
  test("moves one step forward through the sequence", () => {
    assert.equal(getNextStage("RECEIVED"), "DOCS_CHECKED");
    assert.equal(getNextStage("DOCS_CHECKED"), "SUBMITTED");
    assert.equal(getNextStage("SUBMITTED"), "ISSUED");
    assert.equal(getNextStage("ISSUED"), "DELIVERED");
  });

  test("returns null for delivered, on hold and unknown stages", () => {
    assert.equal(getNextStage("DELIVERED"), null);
    assert.equal(getNextStage("ON_HOLD"), null);
    assert.equal(getNextStage("Received"), null); // labels are not codes
  });
});

describe("canHold and canResume", () => {
  test("open orders can be held; held and delivered orders cannot", () => {
    assert.equal(canHold("RECEIVED"), true);
    assert.equal(canHold("ISSUED"), true);
    assert.equal(canHold("ON_HOLD"), false);
    assert.equal(canHold("DELIVERED"), false);
  });

  test("only held orders with a previous stage can be resumed", () => {
    assert.equal(canResume("ON_HOLD", "DOCS_CHECKED"), true); // e.g. PT-1009
    assert.equal(canResume("ON_HOLD", null), false);
    assert.equal(canResume("RECEIVED", null), false);
  });
});

// A fake fetch that records the request and returns a prepared response.
function fakeFetch(response: Response | Error) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    if (response instanceof Error) {
      throw response;
    }
    return response;
  }) as typeof fetch;
  return { fetchFn, calls };
}

describe("sendOrderAction", () => {
  test("sends a JSON POST and returns the data on success", async () => {
    const { fetchFn, calls } = fakeFetch(
      Response.json({ reference: "PT-1003", toStage: "DOCS_CHECKED" })
    );

    const result = await sendOrderAction(
      "/api/orders/PT-1003/stage",
      { newStage: "DOCS_CHECKED", changedBy: "Asha" },
      fetchFn
    );

    assert.deepEqual(result, { ok: true, data: { reference: "PT-1003", toStage: "DOCS_CHECKED" } });
    assert.equal(calls[0].url, "/api/orders/PT-1003/stage");
    assert.equal(calls[0].init?.method, "POST");
    assert.deepEqual(calls[0].init?.headers, { "Content-Type": "application/json" });
    assert.equal(calls[0].init?.body, JSON.stringify({ newStage: "DOCS_CHECKED", changedBy: "Asha" }));
  });

  test("returns the API's error message for a rejected request", async () => {
    const { fetchFn } = fakeFetch(
      Response.json({ error: "Order PT-1004 is already on hold." }, { status: 409 })
    );

    const result = await sendOrderAction("/api/orders/PT-1004/hold", {}, fetchFn);

    assert.deepEqual(result, { ok: false, error: "Order PT-1004 is already on hold." });
  });

  test("falls back to the status code when the response is not JSON", async () => {
    const { fetchFn } = fakeFetch(new Response("Internal Server Error", { status: 500 }));

    const result = await sendOrderAction("/api/orders/PT-1001/resume", {}, fetchFn);

    assert.deepEqual(result, { ok: false, error: "Request failed (HTTP 500)." });
  });

  test("returns a friendly message when the server cannot be reached", async () => {
    const { fetchFn } = fakeFetch(new TypeError("fetch failed"));

    const result = await sendOrderAction("/api/orders/PT-1001/resume", {}, fetchFn);

    assert.deepEqual(result, { ok: false, error: "Could not reach the server. Please try again." });
  });
});
