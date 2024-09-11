"use client";
import { useState } from "react";
import { Entry, Shell, useWorkspace, Download } from "./ui";
const f = (v: string | number) => Number(v).toLocaleString("en-US");
export default function Page() {
  const w = useWorkspace("loanschedule"),
    [principal, setPrincipal] = useState("120000"),
    [rate, setRate] = useState("12"),
    [months, setMonths] = useState("12"),
    [mode, setMode] = useState("REDUCING"),
    [start, setStart] = useState("2024-09-30"),
    [fee, setFee] = useState("0"),
    [selected, setSelected] = useState(""),
    [payment, setPayment] = useState("11200"),
    [on, setOn] = useState("2024-10-30");
  if (!w.user || !w.data)
    return (
      <Entry
        w={w}
        title="LoanSchedule"
        kicker="DETERMINISTIC CREDIT TRANSPARENCY"
        headline="Every installment. Every franc."
        copy="A loan schedule you can explain, not just calculate. Compare interest methods, trace every allocation and bring the principal balance to exact zero."
      />
    );
  const d = w.data,
    loan = d.loans.find((l: any) => l.id === selected) ?? d.loans[0],
    t = loan?.totals ?? { principal: "0", interest: "0", fee: "0", paid: "0" },
    alloc = loan?.state.payments.at(-1);
  return (
    <Shell w={w} title="LoanSchedule" tagline="Numbers, with nothing hidden">
      <div className="hero-row">
        <div>
          <p className="eyebrow">TRANSPARENCY IS THE STARTING POINT</p>
          <h1>
            No mystery.
            <br />
            Just the math.
          </h1>
          <p className="lead">
            Build an exact schedule. Understand the cost. Trace each repayment
            back to principal, interest and fees.
          </p>
        </div>
        <div className="hero-side">
          <span className="badge">DECIMAL ARITHMETIC / HALF-EVEN</span>
          <p style={{ marginTop: 14 }}>
            Equal-principal monthly amortization, not an annuity calculator.
            Whole-franc rounding. The final principal installment absorbs the
            residual.
          </p>
        </div>
      </div>
      <div className="stats">
        {[
          ["Principal remaining", t.principal, "RWF / exact whole francs"],
          [
            "Contractual interest left",
            t.interest,
            "Includes unearned future interest",
          ],
          ["Fees remaining", t.fee, "Assessed at origination"],
          ["Payments recorded", t.paid, "Fully allocated. No floating cents."],
        ].map(([label, value, note]) => (
          <div className="stat" key={label}>
            <span>{label}</span>
            <strong>{f(value)}</strong>
            <small>{note}</small>
          </div>
        ))}
      </div>
      <div className="grid">
        <div>
          <section className="card">
            <p className="eyebrow">01 / DEFINE THE PROMISE</p>
            <h2>Start with clear terms.</h2>
            <label>
              Principal · RWF
              <input
                inputMode="numeric"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
              />
            </label>
            <div className="form-row">
              <label>
                Annual rate · %
                <input
                  inputMode="decimal"
