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
});
it("early reducing principal shortens maturity and reduces unearned interest without charging future interest", () => {
  const s = pay(schedule(terms), {
    id: "early",
    amount: "60000",
    on: "2024-01-31",
  });
  expect(balances(s)).toEqual({
    principal: "60000",
    interest: "2100",
    fee: "0",
  });
  expect(s.payments[0].waivedInterest).toBe("5700");
  expect(s.payments[0].allocations.every((a) => a.bucket === "principal")).toBe(
    true,
  );
  expect(s.rows.at(-1)!.paidPrincipal).toBe("10000");
});
it("full early settlement waives unearned interest; flat pricing remains original-base until principal retired", () => {
  for (const mode of ["FLAT", "REDUCING"] as const) {
    const s = pay(schedule({ ...terms, mode }), {
      id: "settle",
      amount: "120000",
      on: terms.start,
    });
    expect(balances(s)).toEqual({ principal: "0", interest: "0", fee: "0" });
  }
  const p = pay(schedule({ ...terms, mode: "FLAT" }), {
    id: "partial",
    amount: "60000",
    on: terms.start,
  });
  expect(balances(p).interest).toBe("7200");
});
it("every scheduled payment closes principal to exact zero and every ledger payment equals allocations", () => {
  let s = schedule({ ...terms, principal: "100003", fee: "350" });
  for (const r of s.rows) {
    const current = s.rows[r.n - 1],
      amount = new Decimal(current.principal)
        .minus(current.paidPrincipal)
        .plus(new Decimal(current.interest).minus(current.paidInterest))
        .plus(new Decimal(current.fee).minus(current.paidFee));
    if (amount.gt(0))
      s = pay(s, { id: "p" + r.n, amount: amount.toFixed(0), on: r.due });
  }
  expect(balances(s)).toEqual({ principal: "0", interest: "0", fee: "0" });
  for (const p of s.payments)
    expect(
      p.allocations
        .reduce((a, r) => a.plus(r.amount), new Decimal(0))
        .toFixed(0),
    ).toBe(p.amount);
});
it("invalid amounts/dates/terms, backdated payments, duplicate IDs and overpayments fail without mutation", () => {
  expect(() => schedule({ ...terms, start: "2024-02-30" })).toThrow();
  expect(() => schedule({ ...terms, annualRate: "101" })).toThrow();
  const s = pay(schedule(terms), { id: "x", amount: "1200", on: "2024-02-29" });
  for (const p of [
    { id: "x", amount: "1", on: "2024-02-29" },
    { id: "y", amount: "-1", on: "2024-02-29" },
    { id: "y", amount: "1", on: "2024-01-01" },
    { id: "y", amount: "999999", on: "2024-03-31" },
  ])
    expect(() => pay(s, p)).toThrow();
  expect(s.payments).toHaveLength(1);
});
