# ADR 001 — Allocation Policy

**Status:** accepted in this implementation.

## Context

A numeric balance alone hides rounding and repayment policy. Different allocation/interest conventions yield different valid schedules.

## Decision

Use equal-principal monthly schedules, exact Decimal whole-RWF half-even rounding, final residual absorption and explicit fees→accrued interest→due principal→latest future principal allocation.

## Consequences

The result is not an annuity, daily-accrual, statutory APR or jurisdiction-specific payoff engine. Exported allocations make the chosen policy inspectable.
