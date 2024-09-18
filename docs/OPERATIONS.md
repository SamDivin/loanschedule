# Runbook: loanschedule

## Local development

Node 22 recommended (minimum 20.19). `npm ci`, `npm run typecheck`, `npm run build`, `npm start`. Build writes `web-export/`; restart after rebuild so CSP hashes and exported HTML match. Service binds 0.0.0.0:4033 and `/apps/loanschedule/`. Browser resources/APIs are relative to the same service/subpath; no external fonts/CDNs are required.

## Data and authentication

Without DATABASE_URL, PGlite holds the preview data in memory. DATABASE_PATH may specify writable local storage. PostgreSQL mode uses an owner-backed demo schema bootstrap; a reviewed owner-migration/restricted-runtime split is a production prerequisite, not implemented here. This differs from TenantVault's actual restricted-login deployment boundary.

Seeded identities: sam and ines, password `demo-progress2023`. Set DEMO_PASSWORD before first identity seed; changing it does not rotate persisted password hashes. Scrypt-hashed passwords, opaque one-hour sessions, HttpOnly/SameSite cookies or explicit mobile bearer tokens. Mutation role, Origin and CSRF-header checks apply. In production the demo provider requires an explicit DEMO_AUTH_ENABLED=true opt-in; this does not make it a production identity provider.

The aggregate workbench keeps only two heavy databases alive. Eviction discards in-memory data/sessions. No durable-hosting claim is made for that preview.

## Verification

`npm test` runs the local suite. `ADMIN_DATABASE_URL=postgresql://admin:password@localhost:5432/postgres npm run test:postgres` creates/drops an isolated random database. The admin needs CREATE/DROP DATABASE only for provisioning. Never use production databases. SERIALIZABLE PostgreSQL callbacks retry serialization/deadlock failures; stale application revisions are still rejected.

## Financial policy

Whole-RWF amounts are strings; principal up to 12 digits; term 1–120 months; annual nominal rate 0–100% with up to four decimal places. Calculation precision 48 decimal digits, half-even whole-franc rounding. Final installment absorbs the remaining principal. This is equal-principal, not equal-total-payment amortization. Dates preserve the original day and clamp to month end.
