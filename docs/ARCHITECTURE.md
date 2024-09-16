# Architecture: pure money model, transactional commands

`src/shared/engine.ts` is a deterministic immutable-state Decimal engine. Terms generate obligations; payments return a new state plus exact installment/bucket evidence. Only the API creates identities and persistence. Whole-franc rounding is explicit, and the final principal row absorbs the residual.

The Nest API authenticates before transaction entry. Actor/key replay protection binds payloads and loan IDs. Owner-scoped row locks plus expected revision guard concurrent changes; evidence, loan snapshot, revision and replay response commit together. A valid other-user token cannot select or repay the loan. SQL triggers reject evidence updates/deletes under ordinary SQL. An administrative owner is outside that integrity boundary.

Next.js exports the interactive schedule UI; the real API persists loans and returns actual JSON for export. The display uses Number only for bounded presentation; financial operations remain Decimal string arithmetic in the shared engine.

[Policy ADR](ADR-001-allocation-policy.md) · [Runbook](OPERATIONS.md).
