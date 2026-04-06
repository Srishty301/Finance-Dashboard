import express from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { getDb } from "../../storage/db.js";
import { ApiError } from "../errors.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const usersRouter = express.Router();

usersRouter.use(requireAuth, requireRole("admin"));

usersRouter.get("/", (req, res, next) => {
  try {
    const db = getDb();
    const users = db
      .prepare(
        "SELECT id, email, name, role, status, created_at FROM users ORDER BY created_at DESC"
      )
      .all();
    res.json({ users });
  } catch (e) {
    next(e);
  }
});

usersRouter.post("/", (req, res, next) => {
  try {
    const body = z
      .object({
        email: z.string().email(),
        name: z.string().min(1),
        role: z.enum(["viewer", "analyst", "admin"]).default("viewer"),
        status: z.enum(["active", "inactive"]).default("active"),
        password: z.string().min(6),
      })
      .parse(req.body);

    const db = getDb();
    const now = new Date().toISOString();
    const id = randomUUID();

    try {
      db.prepare(
        `INSERT INTO users (id, email, name, role, status, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        body.email.toLowerCase(),
        body.name,
        body.role,
        body.status,
        bcrypt.hashSync(body.password, 10),
        now
      );
    } catch (e) {
      if (String(e?.message || "").includes("UNIQUE")) {
        throw new ApiError(409, "Email already exists");
      }
      throw e;
    }

    const user = db
      .prepare("SELECT id, email, name, role, status, created_at FROM users WHERE id = ?")
      .get(id);
    res.status(201).json({ user });
  } catch (e) {
    next(e);
  }
});

usersRouter.patch("/:id", (req, res, next) => {
  try {
    const params = z.object({ id: z.string().min(1) }).parse(req.params);
    const body = z
      .object({
        name: z.string().min(1).optional(),
        role: z.enum(["viewer", "analyst", "admin"]).optional(),
        status: z.enum(["active", "inactive"]).optional(),
        password: z.string().min(6).optional(),
      })
      .refine((v) => Object.keys(v).length > 0, { message: "No fields provided" })
      .parse(req.body);

    const db = getDb();
    const existing = db
      .prepare("SELECT id, email, role FROM users WHERE id = ?")
      .get(params.id);
    if (!existing) throw new ApiError(404, "User not found");

    const fields = [];
    const values = [];

    if (body.name !== undefined) {
      fields.push("name = ?");
      values.push(body.name);
    }
    if (body.role !== undefined) {
      fields.push("role = ?");
      values.push(body.role);
    }
    if (body.status !== undefined) {
      fields.push("status = ?");
      values.push(body.status);
    }
    if (body.password !== undefined) {
      fields.push("password_hash = ?");
      values.push(bcrypt.hashSync(body.password, 10));
    }

    if (fields.length === 0) throw new ApiError(400, "No updatable fields provided");

    db.prepare(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`).run(
      ...values,
      params.id
    );

    const user = db
      .prepare("SELECT id, email, name, role, status, created_at FROM users WHERE id = ?")
      .get(params.id);
    res.json({ user });
  } catch (e) {
    next(e);
  }
});

