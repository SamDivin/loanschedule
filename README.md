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
