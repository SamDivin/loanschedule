# LoanSchedule

**An explainable amortization engine where every repayment has a destination and principal closes at exact zero.**

TypeScript · Decimal.js · NestJS · PostgreSQL  
Designed and engineered by **Kwitonda Sam Divin** · Kigali, Rwanda

[Architecture](docs/ARCHITECTURE.md) · [Verification](docs/TEST_EVIDENCE.md) · [Operations](docs/OPERATIONS.md)

![LoanSchedule: actual interactive application screenshot](docs/media/workspace.webp)

## Why I built it

A borrower should be able to ask “where did my payment go?” and receive more than a new balance. I built LoanSchedule to make interest methods, rounding decisions and repayment allocation inspectable from the original terms to the final franc.

The engine deliberately implements **equal-principal monthly amortization**, not an annuity/EMI calculator. Naming that choice is as important as calculating it correctly.

## Engineering highlights

- **Deterministic Decimal arithmetic.** Whole-RWF, half-even rounding; no binary floating-point arithmetic in financial calculations.
- **Exact principal conservation.** Rounded shares plus the final residual equal the original principal, including tiny amounts and awkward terms.
- **Two explicit interest models.** Monthly reducing balance versus flat original-principal interest; rates, limits and assumptions are validated.
- **Traceable repayments.** Every accepted payment is allocated to installment-level fee, interest and principal buckets, with immutable SQL-backed evidence.
- **Defined early repayment.** Fees → accrued interest → oldest due principal → latest future principal. Extra principal shortens maturity and reduces unearned future interest under the documented model.
- **Concurrency and replay safety.** Row locks, revision guards, actor-bound idempotency keys and transactional payment evidence prevent duplicate/stale commands from silently changing a schedule.

```mermaid
flowchart LR
  A[Validated loan terms] --> B[Pure Decimal schedule engine]
  B --> C[Exact installment obligations]
  D[Authenticated payment + revision] --> E[Transactional allocation]
  C --> E
  E --> F[Updated remaining obligations]
  E --> G[Immutable allocation evidence]
  E --> H[Replay-safe command response]
```

## Verified invariants

| Invariant | Executed evidence |
|---|---|
