import { expect, it } from "vitest";
import { approvedCsv } from "../lib/measurement/csv";

it("preserves exact volume and escapes spreadsheet formulas, commas and quotes", () => {
  const csv = approvedCsv([{
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", revision: 2,
    submitted_at: "2026-11-30T16:00:00Z", approved_at: "2026-11-30T16:05:00Z",
    snapshot: { project: "=1+1", location: 'Level 1, "East"', boq: "RCC", exact: "0.00000000123456789", ruleset: "rcc-slab-v1" }
  }]);
  expect(csv).toContain(`"'=1+1","Level 1, ""East""","RCC"`);
  expect(csv).toContain('"2","0.00000000123456789","rcc-slab-v1"');
  expect(csv.split("\r\n")).toHaveLength(3);
});
