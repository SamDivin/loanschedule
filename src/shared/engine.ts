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
