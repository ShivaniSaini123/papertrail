// Run with: npm test

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  describeHistoryAction,
  describeHistoryNote,
  formatHistoryTime,
  toActivityEntries,
  toHistoryEntries,
} from "./history.ts";

function row(id: number, changedAt: string, fromStage = "RECEIVED", toStage = "DOCS_CHECKED") {
  return { id, fromStage, toStage, changedBy: "Asha", changedAt: new Date(changedAt), note: null };
}

describe("toHistoryEntries", () => {
  test("puts the newest entries first", () => {
    const entries = toHistoryEntries([
      row(1, "2027-01-11T09:00:00Z"),
      row(3, "2027-01-11T11:00:00Z"),
      row(2, "2027-01-11T10:00:00Z"),
    ]);
    assert.deepEqual(entries.map((e) => e.id), [3, 2, 1]);
  });

  test("orders entries with the same timestamp by id, newest insert first", () => {
    const entries = toHistoryEntries([
      row(4, "2027-01-11T09:00:00Z"),
      row(5, "2027-01-11T09:00:00Z"),
    ]);
    assert.deepEqual(entries.map((e) => e.id), [5, 4]);
  });

  test("returns an empty list for an order with no history", () => {
    assert.deepEqual(toHistoryEntries([]), []);
  });

  test("turns dates into ISO text and keeps every field", () => {
    const [entry] = toHistoryEntries([
      { id: 7, fromStage: "RECEIVED", toStage: "ON_HOLD", changedBy: "Ben", changedAt: new Date("2027-01-11T09:30:00Z"), note: "Missing passport" },
    ]);
    assert.deepEqual(entry, {
      id: 7,
      fromStage: "RECEIVED",
      toStage: "ON_HOLD",
      changedBy: "Ben",
      changedAt: "2027-01-11T09:30:00.000Z",
      note: "Missing passport",
    });
  });

  test("does not change the original array", () => {
    const rows = [row(1, "2027-01-11T09:00:00Z"), row(2, "2027-01-11T10:00:00Z")];
    toHistoryEntries(rows);
    assert.deepEqual(rows.map((r) => r.id), [1, 2]);
  });
});

describe("toActivityEntries", () => {
  test("puts the newest entries first and keeps each entry's order", () => {
    const entries = toActivityEntries([
      { ...row(1, "2027-01-11T09:00:00Z"), orderRef: "PT-1003", customerName: "Mei Tanaka" },
      { ...row(2, "2027-01-11T10:00:00Z"), orderRef: "PT-1001", customerName: "Asha Menon" },
    ]);
    assert.deepEqual(
      entries.map((e) => [e.id, e.orderRef, e.customerName]),
      [
        [2, "PT-1001", "Asha Menon"],
        [1, "PT-1003", "Mei Tanaka"],
      ]
    );
    assert.equal(entries[0].changedAt, "2027-01-11T10:00:00.000Z");
  });

  test("returns an empty list when there is no activity", () => {
    assert.deepEqual(toActivityEntries([]), []);
  });
});

describe("describeHistoryAction", () => {
  test("names holds, resumes and stage changes", () => {
    assert.equal(describeHistoryAction({ fromStage: "RECEIVED", toStage: "ON_HOLD" }), "Put on hold");
    assert.equal(describeHistoryAction({ fromStage: "ON_HOLD", toStage: "DOCS_CHECKED" }), "Resumed");
    assert.equal(describeHistoryAction({ fromStage: "RECEIVED", toStage: "DOCS_CHECKED" }), "Stage advanced");
  });
});

describe("describeHistoryNote", () => {
  test("shows the reason for a hold", () => {
    assert.equal(
      describeHistoryNote({ fromStage: "RECEIVED", toStage: "ON_HOLD", note: "Missing passport" }),
      "Hold reason: Missing passport"
    );
  });

  test("shows the cleared reason for a resume", () => {
    assert.equal(
      describeHistoryNote({ fromStage: "ON_HOLD", toStage: "RECEIVED", note: "Passport scan unreadable" }),
      "Hold reason (cleared on resume): Passport scan unreadable"
    );
  });

  test("shows nothing when there is no note (e.g. resuming legacy PT-1009)", () => {
    assert.equal(describeHistoryNote({ fromStage: "ON_HOLD", toStage: "DOCS_CHECKED", note: null }), null);
    assert.equal(describeHistoryNote({ fromStage: "RECEIVED", toStage: "DOCS_CHECKED", note: "" }), null);
  });

  test("shows other notes as a plain note", () => {
    assert.equal(
      describeHistoryNote({ fromStage: "RECEIVED", toStage: "DOCS_CHECKED", note: "Checked twice" }),
      "Note: Checked twice"
    );
  });
});

describe("formatHistoryTime", () => {
  test("formats a timestamp as date and time in the given timezone", () => {
    assert.equal(formatHistoryTime("2027-01-11T09:30:00.000Z", "UTC"), "Jan 11, 2027, 9:30 AM");
    assert.equal(formatHistoryTime("2027-01-11T09:30:00.000Z", "Asia/Kolkata"), "Jan 11, 2027, 3:00 PM");
  });

  test("shows the correct local date when the timezone crosses midnight", () => {
    assert.equal(formatHistoryTime("2027-01-11T22:00:00.000Z", "Asia/Kolkata"), "Jan 12, 2027, 3:30 AM");
  });
});
