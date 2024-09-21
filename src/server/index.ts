import { createService } from "./service.js";
import express from "express";
const service = await createService();
const host = express();
host.get("/", (_req, res) => res.redirect("/apps/loanschedule/"));
host.use("/apps/loanschedule", service.app);
