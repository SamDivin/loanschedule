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
