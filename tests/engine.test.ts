import { it, expect } from "vitest";
import Decimal from "decimal.js";
import {
  schedule,
  pay,
  balances,
  dueDate,
  type Terms,
} from "../src/shared/engine.js";
const terms: Terms = {
  principal: "120000",
  annualRate: "12",
  months: 12,
  mode: "REDUCING",
  start: "2024-01-31",
  fee: "0",
};
it("equal principal reducing and flat have independently verified interest totals", () => {
  const r = schedule(terms),
    f = schedule({ ...terms, mode: "FLAT" });
  expect(balances(r)).toEqual({
    principal: "120000",
    interest: "7800",
    fee: "0",
  });
  expect(balances(f).interest).toBe("14400");
  expect(r.rows[0].interest).toBe("1200");
  expect(r.rows.at(-1)!.interest).toBe("100");
  expect(
    schedule({ ...terms, principal: "100", annualRate: "6", months: 1 }).rows[0]
      .interest,
  ).toBe("0");
  expect(
