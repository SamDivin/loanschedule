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
