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
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                />
              </label>
              <label>
                Term · months
                <input
                  inputMode="numeric"
                  value={months}
                  onChange={(e) => setMonths(e.target.value)}
                />
              </label>
            </div>
            <label>
              Interest method
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="REDUCING">
                  Reducing balance · equal principal
                </option>
                <option value="FLAT">Flat · original principal</option>
              </select>
            </label>
            <div className="form-row">
              <label>
                Origination date
                <input
                  type="date"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </label>
              <label>
                Origination fee · RWF
                <input
                  inputMode="numeric"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                />
              </label>
            </div>
            <button
              className="primary"
              disabled={w.busy}
              onClick={() =>
                void w.run(async () => {
                  const r = await w.api("loans", {
                    key: crypto.randomUUID(),
                    terms: {
                      principal,
                      annualRate: rate,
                      months: Number(months),
                      mode,
                      start,
                      fee,
                    },
                  });
                  setSelected(r.id);
                  return "Exact schedule created. Principal installments sum to the original principal.";
                })
              }
            >
              Build exact schedule <span aria-hidden="true">↗</span>
            </button>
            <p className="section-note">
              Monthly rate = annual nominal rate / 12. No grace period, penalty,
              compounding or real lending offer. Due dates preserve the original
              day and clamp to month end.
            </p>
          </section>
          {loan && (
            <section className="card">
              <p className="eyebrow">02 / FOLLOW THE PAYMENT</p>
              <h3>One amount. A clear destination.</h3>
              <label>
                Payment · RWF
                <input
                  inputMode="numeric"
                  value={payment}
                  onChange={(e) => setPayment(e.target.value)}
                />
              </label>
              <label>
                Payment date
                <input
                  type="date"
                  value={on}
                  onChange={(e) => setOn(e.target.value)}
                />
              </label>
              <button
                className="primary"
                disabled={
                  w.busy ||
                  (t.principal === "0" && t.interest === "0" && t.fee === "0")
                }
                onClick={() =>
                  void w.run(async () => {
                    await w.api("loans/" + loan.id + "/payments", {
                      key: crypto.randomUUID(),
                      amount: payment,
                      on,
                      revision: loan.revision,
                    });
                    return "Payment recorded. Every franc has an allocation.";
                  })
                }
              >
                Allocate repayment <span aria-hidden="true">↗</span>
              </button>
              <p className="section-note">
                Fees first, then accrued interest, oldest due principal, then
                extra principal from the latest maturity backward. Future
                reducing-balance interest is recalculated. Payments must be
                chronological; overpayment is rejected.
              </p>
            </section>
          )}
          <section className="card evidence">
            <p className="eyebrow">THE ZERO-BALANCE INVARIANT</p>
            <h3>
              The last franc
              <br />
              does not disappear.
            </h3>
            <p>
              Rounded principal shares plus the final residual equal the
              original principal. Every payment equals the sum of its immutable
              allocations.
            </p>
          </section>
        </div>
        <div>
          <section className="card">
            <div className="card-head">
              <div>
                <p className="eyebrow">03 / VERIFY THE JOURNEY</p>
                <h2>The complete picture.</h2>
              </div>
              {loan && (
                <Download
                  value={loan.state}
                  name="loanschedule-evidence.json"
                  label="Export schedule"
                />
              )}
            </div>
            {d.loans.length > 0 && (
              <label style={{ marginBottom: 25 }}>
                Your schedules
                <select
                  value={loan.id}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {d.loans.map((l: any) => (
                    <option key={l.id} value={l.id}>
                      {f(l.state.terms.principal)} RWF ·{" "}
                      {l.state.terms.mode.toLowerCase()} ·{" "}
                      {l.state.terms.months} months · {l.id.slice(-6)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {loan ? (
              <>
                <div className="table-wrap">
                  <table>
                    <caption>
                      Contractual installments · RWF ·{" "}
                      {loan.state.terms.mode.toLowerCase()} balance · revision{" "}
                      {loan.revision}
                    </caption>
                    <thead>
                      <tr>
                        <th>Due</th>
                        <th>Principal</th>
                        <th>Interest</th>
                        <th>Fee</th>
                        <th>Paid principal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loan.state.rows.map((r: any) => (
                        <tr key={r.n}>
                          <td>
                            <strong>{r.due}</strong>
                            <small>Installment {r.n}</small>
                          </td>
                          <td>{f(r.principal)}</td>
                          <td>{f(r.interest)}</td>
                          <td>{f(r.fee)}</td>
                          <td>{f(r.paidPrincipal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="section-note">
                  Principal columns retain the original obligation. Paid
                  principal is cumulative; remaining principal is original minus
                  paid. Future interest may fall after prepayment. Flat future
                  interest stays based on original principal until principal is
                  fully repaid.
                </p>
              </>
            ) : (
              <div className="empty">
                <strong>Clarity begins with the terms.</strong>Create a schedule
                to see each installment, from first payment to exact zero.
              </div>
            )}
          </section>
          {alloc && (
            <section className="card">
              <div className="card-head">
                <h3>The latest payment, unpacked.</h3>
                <span className="badge">{alloc.on}</span>
              </div>
              <p className="section-note">
                Payment {f(alloc.amount)} RWF · future interest waived{" "}
                {f(alloc.waivedInterest)} RWF
              </p>
              <div className="allocation">
                {["fee", "interest", "principal"].map((bucket) => (
                  <div key={bucket}>
                    <small>{bucket.toUpperCase()}</small>
                    <strong>
                      {f(
                        alloc.allocations
                          .filter((a: any) => a.bucket === bucket)
                          .reduce(
                            (n: number, a: any) => n + Number(a.amount),
                            0,
                          ),
                      )}
                    </strong>
                  </div>
                ))}
              </div>
              <div className="table-wrap">
                <table>
                  <caption>Immutable allocation evidence</caption>
                  <thead>
                    <tr>
                      <th>Installment</th>
                      <th>Bucket</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {alloc.allocations.map((a: any, i: number) => (
                      <tr key={i}>
                        <td>{a.installment}</td>
                        <td>{a.bucket}</td>
                        <td>{f(a.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>
    </Shell>
  );
}
