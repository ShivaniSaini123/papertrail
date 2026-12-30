// Run with: npm test
// Uses Node's built-in test runner, so no extra packages are needed.

import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  addWorkingDays,
  calculateDueDate,
  getPriority,
  parseDate,
} from "./dates.ts";

describe("calculateDueDate - normal weeks", () => {
  test("received Monday, 3 working days -> Thursday", () => {
    assert.equal(calculateDueDate("2027-01-04", "FINGERPRINT"), "2027-01-07");
  });

  test("received Monday, 7 working days -> Wednesday next week", () => {
    assert.equal(calculateDueDate("2027-01-04", "APOSTILLE"), "2027-01-13");
  });

  test("received Monday, 10 working days -> Monday two weeks later", () => {
    assert.equal(calculateDueDate("2027-01-04", "POLICE_CERT"), "2027-01-18");
  });

  test("the received date itself is not counted", () => {
    assert.equal(addWorkingDays("2027-01-04", 1), "2027-01-05");
  });
});

describe("calculateDueDate - weekends", () => {
  test("received Thursday skips the weekend", () => {
    assert.equal(calculateDueDate("2027-01-07", "FINGERPRINT"), "2027-01-12");
  });

  test("received Friday: day 1 is Monday", () => {
    assert.equal(calculateDueDate("2027-01-08", "FINGERPRINT"), "2027-01-13");
  });

  test("received Saturday: day 1 is Monday", () => {
    assert.equal(calculateDueDate("2027-01-09", "FINGERPRINT"), "2027-01-13");
  });

  test("received Sunday: day 1 is Monday", () => {
    assert.equal(calculateDueDate("2027-01-10", "FINGERPRINT"), "2027-01-13");
  });

  test("due date never lands on a weekend", () => {
    // Friday + 5 working days = next Friday, not Wednesday.
    assert.equal(addWorkingDays("2027-01-08", 5), "2027-01-15");
  });
});

describe("calculateDueDate - month boundaries", () => {
  test("January into February", () => {
    assert.equal(calculateDueDate("2027-01-28", "APOSTILLE"), "2027-02-08");
  });

  test("end of February (non-leap year) into March", () => {
    assert.equal(calculateDueDate("2027-02-26", "FINGERPRINT"), "2027-03-03");
  });

  test("leap day 2028-02-29 is counted as a working day", () => {
    assert.equal(calculateDueDate("2028-02-28", "FINGERPRINT"), "2028-03-02");
  });
});

describe("calculateDueDate - year boundaries", () => {
  test("police certificate received 2026-12-28 is due 2027-01-11", () => {
    assert.equal(calculateDueDate("2026-12-28", "POLICE_CERT"), "2027-01-11");
  });

  test("fingerprint received 2026-12-30 is due 2027-01-04", () => {
    assert.equal(calculateDueDate("2026-12-30", "FINGERPRINT"), "2027-01-04");
  });

  test("apostille received 2026-12-22 is due 2026-12-31", () => {
    assert.equal(calculateDueDate("2026-12-22", "APOSTILLE"), "2026-12-31");
  });
});

describe("getPriority (reference date Monday 2027-01-11)", () => {
  test("due date in the past -> Late", () => {
    assert.equal(getPriority("2027-01-08", "Submitted"), "Late");
  });

  test("due today -> At risk", () => {
    assert.equal(getPriority("2027-01-11", "Received"), "At risk");
  });

  test("due in 1 working day -> At risk", () => {
    assert.equal(getPriority("2027-01-12", "Received"), "At risk");
  });

  test("due in 2 working days -> At risk", () => {
    assert.equal(getPriority("2027-01-13", "Received"), "At risk");
  });

  test("due in 3 working days -> On track", () => {
    assert.equal(getPriority("2027-01-14", "Received"), "On track");
  });

  test("Delivered orders are never Late", () => {
    assert.equal(getPriority("2027-01-01", "DELIVERED"), "Delivered");
  });

  test("Delivered orders are never At risk", () => {
    assert.equal(getPriority("2027-01-11", "DELIVERED"), "Delivered");
  });

  test("On hold does not pause the SLA: past due -> Late", () => {
    assert.equal(getPriority("2027-01-08", "On hold"), "Late");
  });

  test("On hold due today -> At risk", () => {
    assert.equal(getPriority("2027-01-11", "On hold"), "At risk");
  });
});

describe("getPriority - at-risk window across a weekend", () => {
  // Friday 2027-01-15: the next 2 working days are Monday and Tuesday.
  test("due Tuesday after the weekend -> At risk", () => {
    assert.equal(getPriority("2027-01-19", "Submitted", "2027-01-15"), "At risk");
  });

  test("due Wednesday after the weekend -> On track", () => {
    assert.equal(getPriority("2027-01-20", "Submitted", "2027-01-15"), "On track");
  });

  test("today is Saturday: due Tuesday -> At risk", () => {
    assert.equal(getPriority("2027-01-19", "Submitted", "2027-01-16"), "At risk");
  });
});

describe("addWorkingDays - workingDays input", () => {
  test("zero working days returns the start date unchanged", () => {
    assert.equal(addWorkingDays("2027-01-11", 0), "2027-01-11");
  });

  test("rejects negative numbers", () => {
    assert.throws(() => addWorkingDays("2027-01-11", -1), /Invalid working days/);
  });

  test("rejects decimals", () => {
    assert.throws(() => addWorkingDays("2027-01-11", 1.5), /Invalid working days/);
  });

  test("rejects NaN", () => {
    assert.throws(() => addWorkingDays("2027-01-11", NaN), /Invalid working days/);
  });

  test("rejects Infinity", () => {
    assert.throws(() => addWorkingDays("2027-01-11", Infinity), /Invalid working days/);
  });
});

describe("parseDate", () => {
  test("rejects wrong formats", () => {
    assert.throws(() => parseDate("01/11/2027"));
    assert.throws(() => parseDate("2027-1-11"));
  });

  test("rejects days that do not exist", () => {
    assert.throws(() => parseDate("2027-02-30"));
    assert.throws(() => parseDate("2027-02-29")); // 2027 is not a leap year
  });

  test("getPriority rejects an invalid due date", () => {
    assert.throws(() => getPriority("not-a-date", "Received"));
  });
});
