import express from "express";
import { z } from "zod";
import { getDb } from "../../storage/db.js";
import { requireAuth } from "../middleware/auth.js";

export const dashboardRouter = express.Router();

dashboardRouter.use(requireAuth);

function parseRange(query) {
  return z
    .object({
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    })
    .parse(query);
}

dashboardRouter.get("/summary", (req, res, next) => {
  try {
    const { startDate, endDate } = parseRange(req.query);
    const where = [];
    const params = [];
    if (startDate) {
      where.push("date >= ?");
      params.push(startDate);
    }
    if (endDate) {
      where.push("date <= ?");
      params.push(endDate);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const db = getDb();

    const totals = db
      .prepare(
        `SELECT
           SUM(CASE WHEN type='income' THEN amount_cents ELSE 0 END) AS income_cents,
           SUM(CASE WHEN type='expense' THEN amount_cents ELSE 0 END) AS expense_cents
         FROM records
         ${whereSql}`
      )
      .get(...params);

    const income = Number(totals.income_cents || 0) / 100;
    const expenses = Number(totals.expense_cents || 0) / 100;

    const categories = db
      .prepare(
        `SELECT category,
                SUM(CASE WHEN type='income' THEN amount_cents ELSE 0 END) AS income_cents,
                SUM(CASE WHEN type='expense' THEN amount_cents ELSE 0 END) AS expense_cents
         FROM records
         ${whereSql}
         GROUP BY category
         ORDER BY (income_cents + expense_cents) DESC, category ASC`
      )
      .all(...params)
      .map((r) => ({
        category: r.category,
        income: Number(r.income_cents || 0) / 100,
        expenses: Number(r.expense_cents || 0) / 100,
        net: (Number(r.income_cents || 0) - Number(r.expense_cents || 0)) / 100,
      }));

    const recent = db
      .prepare(
        `SELECT id, amount_cents, type, category, date, notes, created_by, created_at
         FROM records
         ${whereSql}
         ORDER BY date DESC, created_at DESC
         LIMIT 10`
      )
      .all(...params)
      .map((r) => ({
        ...r,
        amount: r.amount_cents / 100,
      }));

    res.json({
      range: { startDate: startDate ?? null, endDate: endDate ?? null },
      totals: {
        income,
        expenses,
        net: income - expenses,
      },
      categories,
      recent,
    });
  } catch (e) {
    next(e);
  }
});

dashboardRouter.get("/trends", (req, res, next) => {
  try {
    const { startDate, endDate } = parseRange(req.query);
    const where = [];
    const params = [];
    if (startDate) {
      where.push("date >= ?");
      params.push(startDate);
    }
    if (endDate) {
      where.push("date <= ?");
      params.push(endDate);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const db = getDb();
    const rows = db
      .prepare(
        `SELECT substr(date, 1, 7) as month,
                SUM(CASE WHEN type='income' THEN amount_cents ELSE 0 END) AS income_cents,
                SUM(CASE WHEN type='expense' THEN amount_cents ELSE 0 END) AS expense_cents
         FROM records
         ${whereSql}
         GROUP BY month
         ORDER BY month ASC`
      )
      .all(...params)
      .map((r) => ({
        month: r.month,
        income: Number(r.income_cents || 0) / 100,
        expenses: Number(r.expense_cents || 0) / 100,
        net: (Number(r.income_cents || 0) - Number(r.expense_cents || 0)) / 100,
      }));

    res.json({
      range: { startDate: startDate ?? null, endDate: endDate ?? null },
      monthly: rows,
    });
  } catch (e) {
    next(e);
  }
});

