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
    schedule({ ...terms, principal: "300", annualRate: "6", months: 1 }).rows[0]
      .interest,
  ).toBe("2");
});
it("month-end clamping retains the original day and leap-year dates", () => {
  expect(dueDate("2024-01-31", 1)).toBe("2024-02-29");
  expect(dueDate("2024-01-31", 2)).toBe("2024-03-31");
  expect(dueDate("2023-01-31", 1)).toBe("2023-02-28");
});
it("final principal residual closes exactly for 500 deterministic awkward schedules including tiny principal", () => {
  for (let i = 1; i <= 500; i++) {
    const principal = String(i * i + 1),
      s = schedule({ ...terms, principal, months: (i % 119) + 1 });
    expect(
      s.rows.reduce((a, r) => a.plus(r.principal), new Decimal(0)).toFixed(0),
    ).toBe(principal);
    expect(s.rows.every((r) => new Decimal(r.principal).gte(0))).toBe(true);
  }
});
it("partial payments allocate fees then accrued interest before principal, with full conservation", () => {
  const s = schedule({ ...terms, fee: "500" }),
    first = pay(s, { id: "p1", amount: "1000", on: "2024-02-29" });
  expect(first.payments[0].allocations).toEqual([
    { installment: 1, bucket: "fee", amount: "500" },
    { installment: 1, bucket: "interest", amount: "500" },
  ]);
  const next = pay(first, { id: "p2", amount: "10700", on: "2024-02-29" });
  expect(next.rows[0]).toMatchObject({
    paidFee: "500",
    paidInterest: "1200",
    paidPrincipal: "10000",
  });
  expect(s.payments).toHaveLength(0);
