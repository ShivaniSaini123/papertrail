// Run with: npm test

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildPriorityQueue,
  explainPriority,
  workingDaysBetween,
  type QueueInput,
} from "./priorityQueue.ts";
import { calculateDueDate, getPriority } from "./dates.ts";
import { REFERENCE_DATE, type ServiceType } from "./config.ts";

const TODAY = "2027-01-11"; // Monday

function order(overrides: Partial<QueueInput> & { reference: string }): QueueInput {
  return {
    stage: "RECEIVED",
    priority: "On track",
    dueDate: "2027-01-20",
    receivedOn: "2027-01-06",
    ...overrides,
  };
}

const ranked = (orders: QueueInput[]) => buildPriorityQueue(orders, TODAY).map((e) => e.reference);

describe("workingDaysBetween", () => {
  test("counts working days after the start, up to and including the end", () => {
    assert.equal(workingDaysBetween("2027-01-11", "2027-01-13"), 2); // Tue, Wed
    assert.equal(workingDaysBetween("2027-01-08", "2027-01-11"), 1); // skips the weekend
    assert.equal(workingDaysBetween("2027-01-11", "2027-01-11"), 0);
    assert.equal(workingDaysBetween("2027-01-13", "2027-01-11"), 0); // end before start
  });
});

describe("ranking rules", () => {
  test("Late comes before At risk, which comes before On track", () => {
    const result = ranked([
      order({ reference: "A", priority: "On track", dueDate: "2027-01-01" }),
      order({ reference: "B", priority: "At risk", dueDate: "2027-01-02" }),
      order({ reference: "C", priority: "Late", dueDate: "2027-01-03" }),
    ]);
    assert.deepEqual(result, ["C", "B", "A"]);
  });

  test("within a group, the earlier due date comes first", () => {
    const result = ranked([
      order({ reference: "A", priority: "Late", dueDate: "2027-01-08" }),
      order({ reference: "B", priority: "Late", dueDate: "2027-01-06" }),
    ]);
    assert.deepEqual(result, ["B", "A"]);
  });

  test("same due date: on hold first, then the earliest stage", () => {
    const result = ranked([
      order({ reference: "A", stage: "ISSUED" }),
      order({ reference: "B", stage: "DOCS_CHECKED" }),
      order({ reference: "C", stage: "ON_HOLD" }),
      order({ reference: "D", stage: "RECEIVED" }),
      order({ reference: "E", stage: "SUBMITTED" }),
    ]);
    assert.deepEqual(result, ["C", "D", "B", "E", "A"]);
  });

  test("same due date and stage: the older received date comes first", () => {
    const result = ranked([
      order({ reference: "A", receivedOn: "2027-01-08" }),
      order({ reference: "B", receivedOn: "2027-01-04" }),
    ]);
    assert.deepEqual(result, ["B", "A"]);
  });
});

describe("ties", () => {
  test("a full tie is ordered by reference (PT-1007 before PT-1008)", () => {
    const twin = { priority: "At risk" as const, dueDate: "2027-01-13", receivedOn: "2027-01-08" };
    assert.deepEqual(
      ranked([order({ reference: "PT-1008", ...twin }), order({ reference: "PT-1007", ...twin })]),
      ["PT-1007", "PT-1008"]
    );
  });

  test("the result does not depend on the input order", () => {
    const orders = [
      order({ reference: "A", priority: "Late", dueDate: "2027-01-08", stage: "ISSUED" }),
      order({ reference: "B", priority: "Late", dueDate: "2027-01-08", stage: "DOCS_CHECKED" }),
      order({ reference: "C", priority: "At risk", dueDate: "2027-01-12" }),
      order({ reference: "D", priority: "At risk", dueDate: "2027-01-12" }),
    ];
    assert.deepEqual(ranked(orders), ranked([...orders].reverse()));
    assert.deepEqual(ranked(orders), ["B", "A", "C", "D"]);
  });

  test("does not change the input array", () => {
    const orders = [order({ reference: "B" }), order({ reference: "A" })];
    buildPriorityQueue(orders, TODAY);
    assert.deepEqual(orders.map((o) => o.reference), ["B", "A"]);
  });
});

describe("delivered orders and queue size", () => {
  test("delivered orders are never in the queue", () => {
    const result = ranked([
      order({ reference: "A", stage: "DELIVERED", priority: "Delivered", dueDate: "2026-12-01" }),
      order({ reference: "B" }),
    ]);
    assert.deepEqual(result, ["B"]);
  });

  test("shows at most 10 orders, ranked 1 to 10", () => {
    const orders = Array.from({ length: 12 }, (_, i) =>
      order({ reference: `PT-${2000 + i}`, dueDate: `2027-01-${String(12 + i).padStart(2, "0")}` })
    );
    const queue = buildPriorityQueue(orders, TODAY);
    assert.equal(queue.length, 10);
    assert.deepEqual(queue.map((e) => e.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(queue[9].reference, "PT-2009");
  });

  test("an empty list gives an empty queue", () => {
    assert.deepEqual(buildPriorityQueue([], TODAY), []);
  });
});

describe("reasons", () => {
  test("explains late, at risk, on track and on hold orders", () => {
    assert.equal(
      explainPriority(order({ reference: "A", priority: "Late", dueDate: "2027-01-06" }), TODAY),
      "Late: 3 working days overdue (due Jan 6)"
    );
    assert.equal(
      explainPriority(order({ reference: "A", priority: "Late", dueDate: "2027-01-08" }), TODAY),
      "Late: 1 working day overdue (due Jan 8)"
    );
    assert.equal(
      explainPriority(order({ reference: "A", priority: "At risk", dueDate: "2027-01-11" }), TODAY),
      "At risk: due today (Jan 11)"
    );
    assert.equal(
      explainPriority(order({ reference: "A", priority: "At risk", dueDate: "2027-01-13" }), TODAY),
      "At risk: due in 2 working days (Jan 13)"
    );
    assert.equal(
      explainPriority(order({ reference: "A", priority: "On track", dueDate: "2027-01-18", stage: "ON_HOLD" }), TODAY),
      "On track: due Jan 18 (5 working days left) · On hold: needs unblocking, SLA still running"
    );
  });
});

describe("sample data", () => {
  test("ranks the 12 sample orders as expected", () => {
    const sample = JSON.parse(readFileSync("data/sample-orders.json", "utf8")) as {
      reference: string;
      service: ServiceType;
      stage: string;
      receivedOn: string;
    }[];

    const inputs: QueueInput[] = sample.map((o) => {
      const dueDate = calculateDueDate(o.receivedOn, o.service);
      return {
        reference: o.reference,
        stage: o.stage,
        priority: getPriority(dueDate, o.stage, REFERENCE_DATE),
        dueDate,
        receivedOn: o.receivedOn,
      };
    });

    const queue = buildPriorityQueue(inputs, REFERENCE_DATE);

    assert.deepEqual(queue.map((e) => e.reference), [
      "PT-1009", // Late, due Jan 6, on hold
      "PT-1001", // Late, due Jan 7
      "PT-1012", // Late, due Jan 8, Documents checked
      "PT-1010", // Late, due Jan 8, Issued (later stage)
      "PT-1002", // At risk, due today
      "PT-1003", // At risk, due Jan 12
      "PT-1007", // At risk, due Jan 13 (full tie with PT-1008, reference decides)
      "PT-1008",
      "PT-1006", // On track, due Jan 15
      "PT-1004", // On track, due Jan 18, on hold
    ]);
    // PT-1005 is delivered; PT-1011 is the 11th open order.
    assert.equal(queue.some((e) => e.reference === "PT-1005" || e.reference === "PT-1011"), false);
  });
});
