import express from "express";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { getDb } from "../../storage/db.js";
import { ApiError } from "../errors.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const recordsRouter = express.Router();

recordsRouter.use(requireAuth);

function parsePagination(query) {
  const q = z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
    })
    .parse(query);
  return q;
}

recordsRouter.get("/", (req, res, next) => {
  try {
    const filters = z
      .object({
        type: z.enum(["income", "expense"]).optional(),
        category: z.string().min(1).optional(),
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      })
      .parse(req.query);

    const { page, pageSize } = parsePagination(req.query);

    const where = [];
    const params = [];

    if (filters.type) {
      where.push("type = ?");
      params.push(filters.type);
    }
    if (filters.category) {
      where.push("category = ?");
      params.push(filters.category);
    }
    if (filters.startDate) {
      where.push("date >= ?");
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      where.push("date <= ?");
      params.push(filters.endDate);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const offset = (page - 1) * pageSize;

    const db = getDb();
    const total = db
      .prepare(`SELECT COUNT(*) as c FROM records ${whereSql}`)
      .get(...params).c;

    const rows = db
      .prepare(
        `SELECT id, amount_cents, type, category, date, notes, created_by, created_at, updated_at
         FROM records
         ${whereSql}
         ORDER BY date DESC, created_at DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, pageSize, offset);

    res.json({
      page,
      pageSize,
      total,
      records: rows.map((r) => ({
        ...r,
        amount: r.amount_cents / 100,
      })),
    });
  } catch (e) {
    next(e);
  }
});

recordsRouter.post("/", requireRole("admin"), (req, res, next) => {
  try {
    const body = z
      .object({
        amount: z.number().finite(),
        type: z.enum(["income", "expense"]),
        category: z.string().min(1),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        notes: z.string().max(5000).optional(),
      })
      .parse(req.body);

    const amountCents = Math.round(body.amount * 100);
    if (!Number.isFinite(amountCents) || amountCents === 0) {
      throw new ApiError(400, "Amount must be non-zero");
    }

    const id = randomUUID();
    const now = new Date().toISOString();
    const db = getDb();

    db.prepare(
      `INSERT INTO records (id, amount_cents, type, category, date, notes, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      amountCents,
      body.type,
      body.category,
      body.date,
      body.notes ?? null,
      req.user.id,
      now,
      now
    );

    const rec = db
      .prepare(
        `SELECT id, amount_cents, type, category, date, notes, created_by, created_at, updated_at
         FROM records WHERE id = ?`
      )
      .get(id);

    res.status(201).json({
      record: { ...rec, amount: rec.amount_cents / 100 },
    });
  } catch (e) {
    next(e);
  }
});

recordsRouter.patch("/:id", requireRole("admin"), (req, res, next) => {
  try {
    const params = z.object({ id: z.string().min(1) }).parse(req.params);
    const body = z
      .object({
        amount: z.number().finite().optional(),
        type: z.enum(["income", "expense"]).optional(),
        category: z.string().min(1).optional(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        notes: z.string().max(5000).nullable().optional(),
      })
      .refine((v) => Object.keys(v).length > 0, { message: "No fields provided" })
      .parse(req.body);

    const db = getDb();
    const existing = db.prepare("SELECT id FROM records WHERE id = ?").get(params.id);
    if (!existing) throw new ApiError(404, "Record not found");

    const fields = [];
    const values = [];

    if (body.amount !== undefined) {
      const cents = Math.round(body.amount * 100);
      if (!Number.isFinite(cents) || cents === 0) throw new ApiError(400, "Amount must be non-zero");
      fields.push("amount_cents = ?");
      values.push(cents);
    }
    if (body.type !== undefined) {
      fields.push("type = ?");
      values.push(body.type);
    }
    if (body.category !== undefined) {
      fields.push("category = ?");
      values.push(body.category);
    }
    if (body.date !== undefined) {
      fields.push("date = ?");
      values.push(body.date);
    }
    if (body.notes !== undefined) {
      fields.push("notes = ?");
      values.push(body.notes);
    }

    fields.push("updated_at = ?");
    values.push(new Date().toISOString());

    db.prepare(`UPDATE records SET ${fields.join(", ")} WHERE id = ?`).run(
      ...values,
      params.id
    );

    const rec = db
      .prepare(
        `SELECT id, amount_cents, type, category, date, notes, created_by, created_at, updated_at
         FROM records WHERE id = ?`
      )
      .get(params.id);

    res.json({ record: { ...rec, amount: rec.amount_cents / 100 } });
  } catch (e) {
    next(e);
  }
});

recordsRouter.delete("/:id", requireRole("admin"), (req, res, next) => {
  try {
    const params = z.object({ id: z.string().min(1) }).parse(req.params);
    const db = getDb();
    const info = db.prepare("DELETE FROM records WHERE id = ?").run(params.id);
    if (info.changes === 0) throw new ApiError(404, "Record not found");
    res.status(204).send();
  } catch (e) {
    next(e);
  }
});

