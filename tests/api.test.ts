import { beforeAll, afterAll, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import crypto from "node:crypto";
import { createService } from "../src/server/service.js";
let s: Awaited<ReturnType<typeof createService>>, host: express.Express;
const tokens: Record<string, string> = {},
  base = "/apps/loanschedule/api",
  key = () => crypto.randomUUID();
const post = (p: string, b: any, u = "sam") =>
  request(host)
    .post(base + "/" + p)
    .set("Authorization", "Bearer " + tokens[u])
    .send(b);
const terms = {
  principal: "100003",
  annualRate: "12",
  months: 3,
  mode: "REDUCING",
  start: "2024-01-31",
  fee: "300",
};
beforeAll(async () => {
  s = await createService();
  host = express();
  host.use("/apps/loanschedule", s.app);
  for (const userId of ["sam", "ines"]) {
    const r = await request(host)
      .post(base + "/session")
      .set("X-Requested-With", "progression")
      .send({ userId, password: "demo-progress2023", channel: "mobile" });
    tokens[userId] = r.body.token;
  }
}, 30000);
afterAll(async () => {
  await s.dispose();
});
it("schedule creation is atomic/idempotent and conflicting keys fail", async () => {
  const b = { key: key(), terms },
    r = await post("loans", b);
  expect(r.status).toBe(201);
  expect((await post("loans", b)).body.id).toBe(r.body.id);
  expect(
    (await post("loans", { ...b, terms: { ...terms, principal: "1" } })).status,
  ).toBe(422);
});
it("valid other-user tokens cannot read or mutate a loan; injected owner fields rejected", async () => {
  const r = await post("loans", { key: key(), terms });
  expect(
    (
      await post(
        "loans/" + r.body.id + "/payments",
        { key: key(), amount: "1", on: "2024-02-29", revision: 0 },
        "ines",
      )
    ).status,
  ).toBe(404);
  const other = await request(host)
    .get(base + "/workspace")
    .set("Authorization", "Bearer " + tokens.ines);
  expect(other.body.loans.some((l: any) => l.id === r.body.id)).toBe(false);
  expect(
    (await post("loans", { key: key(), terms, owner_id: "ines" })).status,
  ).toBe(400);
});
it("concurrent payments use revision guards; replay produces exactly one immutable evidence row", async () => {
  const loan = (await post("loans", { key: key(), terms })).body.id,
    b = { key: key(), amount: "5000", on: "2024-02-29", revision: 0 };
  const replies = await Promise.all([
    post("loans/" + loan + "/payments", b),
    post("loans/" + loan + "/payments", { ...b, key: key() }),
  ]);
  expect(replies.map((r) => r.status).sort()).toEqual([201, 409]);
  const winner = replies.find((r) => r.status === 201)!;
  expect(winner.body.state.payments).toHaveLength(1);
  expect(
    (
      await s.db.query("SELECT * FROM payment_evidence WHERE loan_id=$1", [
        loan,
      ])
    ).rows,
  ).toHaveLength(1);
  await expect(
    s.db.query("UPDATE payment_evidence SET payment='{}' WHERE loan_id=$1", [
      loan,
    ]),
  ).rejects.toThrow(/IMMUTABLE/);
});
it("payment retry returns exact snapshot; overpayment/backdated failure leaves state/revision unchanged", async () => {
  const loan = (await post("loans", { key: key(), terms })).body.id,
    b = { key: key(), amount: "5000", on: "2024-02-29", revision: 0 };
  const first = await post("loans/" + loan + "/payments", b);
  expect((await post("loans/" + loan + "/payments", b)).body).toEqual(
    first.body,
  );
  expect(
    (
      await post("loans/" + loan + "/payments", {
        ...b,
        key: key(),
        amount: "99999999",
        revision: 1,
      })
    ).status,
  ).toBe(422);
  const row = (await s.db.query<any>("SELECT * FROM loans WHERE id=$1", [loan]))
    .rows[0];
  expect(row.revision).toBe(1);
  expect(row.state.payments).toHaveLength(1);
});
it("unauthenticated mutations and cross-origin cookie operations fail closed", async () => {
  expect(
    (
      await request(host)
        .post(base + "/loans")
        .set("X-Requested-With", "progression")
        .send({ key: key(), terms })
    ).status,
  ).toBe(401);
  expect(
    (
      await request(host)
        .post(base + "/session")
        .set("Origin", "https://evil.example")
        .set("X-Requested-With", "progression")
        .send({ userId: "sam", password: "demo-progress2023" })
    ).status,
  ).toBe(403);
});
