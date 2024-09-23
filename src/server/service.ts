import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { openDatabase, type Database } from "./database.js";
import { runtime, fail, uid, hash, type Route } from "./runtime.js";
import {
  schedule,
  pay,
  totals,
  termsSchema,
  type State,
} from "../shared/engine.js";
const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
export async function createService(injected?: Database) {
  const db = injected ?? (await openDatabase());
  await db.exec(
    `CREATE TABLE IF NOT EXISTS loans(id text PRIMARY KEY,owner_id text NOT NULL,state jsonb NOT NULL,revision integer NOT NULL DEFAULT 0,created_at timestamptz NOT NULL DEFAULT now());CREATE TABLE IF NOT EXISTS loan_commands(actor text NOT NULL,key text NOT NULL,digest text NOT NULL,response jsonb NOT NULL,PRIMARY KEY(actor,key));CREATE TABLE IF NOT EXISTS payment_evidence(id text PRIMARY KEY,loan_id text NOT NULL REFERENCES loans(id),actor text NOT NULL,payment jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());CREATE OR REPLACE FUNCTION payment_evidence_guard() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'PAYMENT_EVIDENCE_IMMUTABLE';END;$$;DROP TRIGGER IF EXISTS evidence_guard ON payment_evidence;CREATE TRIGGER evidence_guard BEFORE UPDATE OR DELETE ON payment_evidence FOR EACH ROW EXECUTE FUNCTION payment_evidence_guard();`,
  );
  const routes: Route[] = [
    {
      method: "GET",
      path: "workspace",
      handle: async ({ user }) => ({
        loans: (
          await db.query<any>(
            "SELECT * FROM loans WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 50",
            [user.id],
          )
        ).rows.map((l) => ({ ...l, totals: totals(l.state) })),
        policy: {
          rounding: "RWF whole francs, half-even",
          amortization: "Equal principal; final installment absorbs residual",
          prepayment:
            "Fees, accrued interest, due principal, then latest future principal",
          interest:
            "Monthly contractual interest; no delinquency penalties or compounding",
        },
      }),
    },
    {
      method: "POST",
      path: "loans",
      roles: ["MEMBER"],
      handle: async ({ req, user }) => {
        const body = z
            .object({ key: z.string().uuid(), terms: termsSchema })
            .strict()
            .parse(req.body),
          digest = hash(JSON.stringify(body));
        return db.transaction(async (tx) => {
          await tx.query("SELECT id FROM demo_users WHERE id=$1 FOR UPDATE", [
            user.id,
          ]);
          const old = (
            await tx.query<any>(
              "SELECT * FROM loan_commands WHERE actor=$1 AND key=$2",
              [user.id, body.key],
            )
          ).rows[0];
          if (old) {
            if (old.digest !== digest)
              fail(422, "IDEMPOTENCY_PAYLOAD_MISMATCH");
            return old.response;
          }
          const state = schedule(body.terms),
            id = uid("loan");
          await tx.query(
            "INSERT INTO loans(id,owner_id,state) VALUES($1,$2,$3)",
            [id, user.id, JSON.stringify(state)],
          );
          const response = { id, state, totals: totals(state) };
          await tx.query("INSERT INTO loan_commands VALUES($1,$2,$3,$4)", [
            user.id,
            body.key,
            digest,
            JSON.stringify(response),
          ]);
          return response;
        });
      },
    },
    {
      method: "POST",
      path: "loans/:id/payments",
      roles: ["MEMBER"],
      handle: async ({ req, user }) => {
        const body = z
            .object({
              key: z.string().uuid(),
              amount: z.string().regex(/^[1-9]\d{0,13}$/),
              on: z.iso.date(),
              revision: z.number().int().nonnegative(),
            })
            .strict()
            .parse(req.body),
          digest = hash(JSON.stringify({ id: req.params.id, ...body }));
        return db.transaction(async (tx) => {
          await tx.query("SELECT id FROM demo_users WHERE id=$1 FOR UPDATE", [
            user.id,
          ]);
          const old = (
            await tx.query<any>(
              "SELECT * FROM loan_commands WHERE actor=$1 AND key=$2",
              [user.id, body.key],
            )
          ).rows[0];
          if (old) {
            if (old.digest !== digest)
              fail(422, "IDEMPOTENCY_PAYLOAD_MISMATCH");
            return old.response;
          }
          const loan = (
            await tx.query<any>(
              "SELECT * FROM loans WHERE id=$1 AND owner_id=$2 FOR UPDATE",
              [req.params.id, user.id],
            )
          ).rows[0];
          if (!loan) fail(404, "LOAN_NOT_FOUND");
          if (loan.revision !== body.revision) fail(409, "STALE_REVISION");
          let state: State;
          try {
            state = pay(loan.state, {
              id: uid("payment"),
              amount: body.amount,
              on: body.on,
            });
          } catch (e) {
            fail(422, (e as Error).message);
          }
          const payment = state!.payments.at(-1)!;
          await tx.query(
            "UPDATE loans SET state=$1,revision=revision+1 WHERE id=$2",
            [JSON.stringify(state!), loan.id],
          );
          await tx.query(
            "INSERT INTO payment_evidence(id,loan_id,actor,payment) VALUES($1,$2,$3,$4)",
            [payment.id, loan.id, user.id, JSON.stringify(payment)],
          );
          const response = {
            id: loan.id,
            revision: loan.revision + 1,
            state: state!,
            totals: totals(state!),
          };
          await tx.query("INSERT INTO loan_commands VALUES($1,$2,$3,$4)", [
            user.id,
            body.key,
            digest,
            JSON.stringify(response),
          ]);
          return response;
        });
      },
    },
  ];
  const web = await runtime({
    db,
    root: ROOT,
    slug: "loanschedule",
    users: [
      { id: "sam", name: "Sam Divin", role: "MEMBER" },
      { id: "ines", name: "Inès Keza", role: "MEMBER" },
    ],
    routes,
  });
  return { ...web, db };
}
