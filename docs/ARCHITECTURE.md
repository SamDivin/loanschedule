# Architecture: pure money model, transactional commands

`src/shared/engine.ts` is a deterministic immutable-state Decimal engine. Terms generate obligations; payments return a new state plus exact installment/bucket evidence. Only the API creates identities and persistence. Whole-franc rounding is explicit, and the final principal row absorbs the residual.

