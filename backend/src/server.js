import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import morgan from "morgan";

import { initDb } from "./storage/db.js";
import { errorHandler, notFoundHandler } from "./web/errors.js";
import { authRouter } from "./web/routes/auth.js";
import { usersRouter } from "./web/routes/users.js";
import { recordsRouter } from "./web/routes/records.js";
import { dashboardRouter } from "./web/routes/dashboard.js";

const app = express();

app.use(cors({ origin: true, credentials: false }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/auth", authRouter);
app.use("/users", usersRouter);
app.use("/records", recordsRouter);
app.use("/dashboard", dashboardRouter);

app.use(notFoundHandler);
app.use(errorHandler);

const port = Number(process.env.PORT || 4000);

initDb();
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on http://localhost:${port}`);
});

