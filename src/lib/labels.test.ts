// Run with: npm test

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { formatDisplayDate, getTodayLabels, stageLabels } from "./labels.ts";

describe("labels", () => {
  test("formats YYYY-MM-DD dates for display without timezone shifts", () => {
    assert.equal(formatDisplayDate("2027-01-18"), "Jan 18, 2027");
    assert.equal(formatDisplayDate("2026-12-31"), "Dec 31, 2026");
  });

  test("builds the header labels from the business date", () => {
    assert.deepEqual(getTodayLabels("2027-01-11"), {
      long: "Monday, January 11, 2027",
      short: "Jan 11, 2027",
    });
  });

  test("has a label for every stage code", () => {
    for (const code of ["RECEIVED", "DOCS_CHECKED", "SUBMITTED", "ISSUED", "DELIVERED", "ON_HOLD"]) {
      assert.ok(stageLabels[code], `missing label for ${code}`);
    }
  });
});
