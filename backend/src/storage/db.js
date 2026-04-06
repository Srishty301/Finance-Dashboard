import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

let db;

function resolveDbPath() {
  const configured = process.env.DATABASE_PATH || "./data/app.sqlite";
  // Resolve relative to backend/ working directory
  const abs = path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
  return abs;
}

function ensureDirForFile(filePath) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
}

function migrate(database) {
  database.pragma("foreign_keys = ON");

  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('viewer','analyst','admin')),
      status TEXT NOT NULL CHECK(status IN ('active','inactive')),
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS records (
      id TEXT PRIMARY KEY,
      amount_cents INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('income','expense')),
      category TEXT NOT NULL,
      date TEXT NOT NULL, -- YYYY-MM-DD
      notes TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    CREATE INDEX IF NOT EXISTS idx_records_date ON records(date);
    CREATE INDEX IF NOT EXISTS idx_records_type ON records(type);
    CREATE INDEX IF NOT EXISTS idx_records_category ON records(category);
  `);
}

function seed(database) {
  const row = database.prepare("SELECT COUNT(*) as c FROM users").get();
  if (row.c > 0) return;

  const now = new Date().toISOString();
  const insert = database.prepare(`
    INSERT INTO users (id, email, name, role, status, password_hash, created_at)
    VALUES (@id, @email, @name, @role, @status, @password_hash, @created_at)
  `);

  const seedUsers = [
    {
      email: "admin@example.com",
      name: "Admin",
      role: "admin",
      status: "active",
      password: "admin123",
    },
    {
      email: "analyst@example.com",
      name: "Analyst",
      role: "analyst",
      status: "active",
      password: "analyst123",
    },
    {
      email: "viewer@example.com",
      name: "Viewer",
      role: "viewer",
      status: "active",
      password: "viewer123",
    },
  ];

  const tx = database.transaction(() => {
    for (const u of seedUsers) {
      insert.run({
        id: randomUUID(),
        email: u.email.toLowerCase(),
        name: u.name,
        role: u.role,
        status: u.status,
        password_hash: bcrypt.hashSync(u.password, 10),
        created_at: now,
      });
    }
  });
  tx();
}

export function initDb() {
  if (db) return db;

  const dbPath = resolveDbPath();
  ensureDirForFile(dbPath);

  db = new Database(dbPath);
  migrate(db);
  seed(db);

  return db;
}

export function getDb() {
  if (!db) return initDb();
  return db;
}

