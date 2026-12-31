import test from "node:test";
import assert from "node:assert/strict";
import { reportRange } from "./report-range.js";

const range = (from, till, tz="Asia/Kolkata") =>
  reportRange({from,till}, tz, Date.parse("2026-01-01T12:00Z"));

test("both selected dates are included in Kolkata", () => {
  const r = range("2025-05-01","2025-05-02");
  assert.equal(+r.oldest, Date.parse("2025-04-30T18:30Z")/1000);
  assert.equal(+r.latest, Date.parse("2025-05-02T18:30Z")/1000);
});
test("single day across daylight saving changes", () => {
  for (const [day,hours] of [["2025-03-09",23],["2025-11-02",25]]) {
    const r = range(day,day,"America/New_York");
    assert.equal(r.latest-r.oldest,hours*3600);
  }
});
test("rejects invalid, incomplete, reversed and future dates", () => {
  for (const date of ["2025-02-30",undefined,"2026-01-02","2025-01-01"]) {
    assert.throws(()=>range("2025-02-01", date), {status:422});
  }
});
