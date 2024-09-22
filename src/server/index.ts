import { createService } from "./service.js";
import express from "express";
const service = await createService();
const host = express();
host.get("/", (_req, res) => res.redirect("/apps/loanschedule/"));
host.use("/apps/loanschedule", service.app);
const server = host.listen(Number(process.env.PORT ?? 4033), "0.0.0.0", () =>
  console.log("loanschedule listening"),
);
process.once("SIGTERM", () => {
  server.close();
  void service.dispose();
});
