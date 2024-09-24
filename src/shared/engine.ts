import Decimal from "decimal.js";
import { z } from "zod";
const D = Decimal.clone({ precision: 48, rounding: Decimal.ROUND_HALF_EVEN });
const money = (v: Decimal.Value) => new D(v).toDecimalPlaces(0);
export const termsSchema = z
  .object({
    principal: z.string().regex(/^[1-9]\d{0,11}$/),
    annualRate: z
      .string()
      .regex(/^\d{1,3}(\.\d{1,4})?$/)
      .refine((v) => new D(v).lte(100)),
    months: z.number().int().min(1).max(120),
    mode: z.enum(["REDUCING", "FLAT"]),
    start: z.iso.date(),
    fee: z.string().regex(/^\d{1,9}$/),
  })
  .strict();
export type Terms = z.infer<typeof termsSchema>;
export type Row = {
  n: number;
  due: string;
  principal: string;
  interest: string;
  fee: string;
  paidPrincipal: string;
  paidInterest: string;
  paidFee: string;
};
export type Allocation = {
  installment: number;
  bucket: "fee" | "interest" | "principal";
  amount: string;
};
export type Payment = {
  id: string;
  amount: string;
  on: string;
  allocations: Allocation[];
  waivedInterest: string;
};
export type State = { terms: Terms; rows: Row[]; payments: Payment[] };
export function dueDate(start: string, n: number) {
  const [y, m, d] = start.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + n, 1));
  date.setUTCDate(
    Math.min(
      d,
      new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
      ).getUTCDate(),
    ),
  );
  return date.toISOString().slice(0, 10);
}
export function schedule(input: Terms): State {
  const terms = termsSchema.parse(input),
    rows: Row[] = [];
  let balance = new D(terms.principal);
  const share = money(balance.div(terms.months)),
    rate = new D(terms.annualRate).div(1200);
  for (let n = 1; n <= terms.months; n++) {
    const principal =
      n === terms.months ? balance : Decimal.min(share, balance);
    rows.push({
      n,
      due: dueDate(terms.start, n),
      principal: principal.toFixed(0),
      interest: money(
        new D(terms.mode === "FLAT" ? terms.principal : balance).mul(rate),
      ).toFixed(0),
      fee: n === 1 ? terms.fee : "0",
      paidPrincipal: "0",
      paidInterest: "0",
      paidFee: "0",
    });
    balance = balance.minus(principal);
  }
  return { terms, rows, payments: [] };
}
export function balances(s: State) {
  return s.rows.reduce(
    (a, r) => ({
      principal: new D(a.principal)
        .plus(r.principal)
        .minus(r.paidPrincipal)
        .toFixed(0),
      interest: new D(a.interest)
        .plus(r.interest)
        .minus(r.paidInterest)
        .toFixed(0),
      fee: new D(a.fee).plus(r.fee).minus(r.paidFee).toFixed(0),
    }),
    { principal: "0", interest: "0", fee: "0" },
  );
}
export function pay(
  source: State,
  input: { id: string; amount: string; on: string },
): State {
  if (
    !/^[1-9]\d{0,13}$/.test(input.amount) ||
    !z.iso.date().safeParse(input.on).success
  )
    throw Error("INVALID_PAYMENT");
  if (
    input.on < source.terms.start ||
    input.on < (source.payments.at(-1)?.on ?? source.terms.start)
  )
    throw Error("PAYMENTS_MUST_BE_CHRONOLOGICAL");
  if (source.payments.some((p) => p.id === input.id))
    throw Error("DUPLICATE_PAYMENT_ID");
  const s = structuredClone(source),
    allocations: Allocation[] = [];
  let left = new D(input.amount);
  const outstanding = balances(s);
  const accrued = s.rows
    .filter((r) => r.due <= input.on)
    .reduce((a, r) => a.plus(r.interest).minus(r.paidInterest), new D(0));
  if (left.gt(new D(outstanding.principal).plus(outstanding.fee).plus(accrued)))
    throw Error("OVERPAYMENT");
  const take = (r: Row, bucket: "fee" | "interest" | "principal") => {
    const field = (
        {
          fee: "paidFee",
          interest: "paidInterest",
          principal: "paidPrincipal",
        } as const
      )[bucket],
      amount = Decimal.min(left, new D(r[bucket]).minus(r[field]));
    if (amount.gt(0)) {
      r[field] = new D(r[field]).plus(amount).toFixed(0);
      left = left.minus(amount);
      allocations.push({ installment: r.n, bucket, amount: amount.toFixed(0) });
    }
  };
  // Fees are assessed at origination; then accrued interest and oldest due principal.
  for (const r of s.rows) take(r, "fee");
  for (const r of s.rows.filter((r) => r.due <= input.on)) take(r, "interest");
  for (const r of s.rows.filter((r) => r.due <= input.on)) take(r, "principal");
  // Extra principal shortens maturity: retire latest principal first. Future interest is unearned.
  for (const r of [...s.rows].reverse().filter((r) => r.due > input.on))
    take(r, "principal");
  if (!left.isZero()) throw Error("ALLOCATION_NOT_CONSERVED");
  let opening = new D(balances(s).principal),
    waived = new D(0);
  for (const r of s.rows) {
    if (r.due > input.on) {
      const next = opening.isZero()
        ? new D(0)
        : money(
            (s.terms.mode === "FLAT" ? new D(s.terms.principal) : opening).mul(
              new D(s.terms.annualRate).div(1200),
            ),
          );
      waived = waived.plus(new D(r.interest).minus(next));
      r.interest = next.toFixed(0);
    }
    opening = opening.minus(new D(r.principal).minus(r.paidPrincipal));
  }
  s.payments.push({ ...input, allocations, waivedInterest: waived.toFixed(0) });
  return s;
}
export function totals(s: State) {
  const outstanding = balances(s);
  return {
    ...outstanding,
    total: new D(outstanding.principal)
      .plus(outstanding.interest)
      .plus(outstanding.fee)
      .toFixed(0),
    paid: s.payments.reduce((a, p) => a.plus(p.amount), new D(0)).toFixed(0),
  };
}
