# LoanSchedule

> **Current repository status:** Public personal repository [SamDivin/loanschedule](https://github.com/SamDivin/loanschedule). [Publication and timeline provenance](docs/PUBLICATION.md). Earlier pending-publication notes below are retained local-handover snapshots, superseded by this record.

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
| Principal installments sum exactly to the original amount | **500 deterministic awkward schedules** |
| Known reducing/flat totals | **120,000 RWF / 12 months / 12% → 7,800 vs 14,400 interest** |
| Partial payments conserve funds | **Payment amount = sum of allocation buckets** |
| Early settlement | **Principal and payable buckets close at exact zero** |
| End-of-month behavior | **Jan 31 → leap-day Feb 29 → Mar 31** |
| Duplicate/stale/unauthorized writes | **Replay, revision and valid-other-user-token tests** |

**8 pure engine cases + 5 API integration cases on each of PGlite and PostgreSQL 17.12**. The engine cases are not claimed as a second database-specific suite. [Executed evidence](docs/TEST_EVIDENCE.md).

## Run locally

```sh
npm ci
npm run build
npm start
# http://localhost:4033/apps/loanschedule/
```

Sign in as `sam` or `ines`, password `demo-progress2023`. Create a reducing or flat schedule, make a partial/early payment and export the actual schedule/allocation JSON. Users cannot read or repay each other's loans.

```sh
npm run typecheck
npm test
ADMIN_DATABASE_URL=postgresql://admin:password@localhost:5432/postgres npm run test:postgres
```

The PostgreSQL runner creates and drops an isolated random database. Never point destructive test tooling at production. [Operations](docs/OPERATIONS.md).

## Model boundaries are part of the contract

Monthly nominal rate = annual rate / 12. Interest is contractual monthly interest, not daily accrual or delinquency compounding. Origination fees are immediately payable. Future flat interest retains its original-principal base until principal is retired; no external lending regulation or payoff-quote convention is implied. Payments must be chronological; overpayment is rejected rather than converted into an unmodelled credit balance.

No annuity/EMI, grace periods, late penalties, foreign exchange, real funds movement or regulatory APR calculation is implemented. These are explicit scope decisions, not hidden assumptions. [Financial-policy ADR](docs/ADR-001-allocation-policy.md).

---

## Project context

Part of my systems-engineering portfolio, built around the Engineering Progression curriculum. The 2024-09 label is a retrospective curriculum position, not a claim of contemporaneous development. [History provenance](docs/HISTORY_PROVENANCE.md).

**Repository status:** verified local implementation; planned public repository under personal account `SamDivin`. Published under the personal account; see [publication record](docs/PUBLICATION.md). No CI success badge, user adoption, production uptime or external-provider certification is claimed. Deployment gates and unexecuted checks are documented in the linked operations guide.
