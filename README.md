# Finance Data Processing and Access Control (React + Express)

Backend assignment implementation with:

- Express + SQLite persistence
- JWT authentication
- Role-based access control (Viewer, Analyst, Admin)
- Financial records CRUD + filtering
- Dashboard summary + trends
- Minimal React UI to exercise the API

## Tech

- Backend: Node.js, Express, SQLite (`better-sqlite3`), Zod, JWT
- Frontend: React (Vite)

## Setup

### 1) Backend

```bash
cd backend
npm install
npm run dev
```

The API runs on `http://localhost:4000`.

On first run it creates a SQLite DB at `backend/data/app.sqlite` and seeds users:

- Admin: `admin@example.com` / `admin123`
- Analyst: `analyst@example.com` / `analyst123`
- Viewer: `viewer@example.com` / `viewer123`

### 2) Frontend

```bash
cd frontend
npm install
npm run dev
```

The UI runs on `http://localhost:5173`.

## Roles & Permissions

- Viewer: can read records + dashboard summaries
- Analyst: can read records + dashboard summaries
- Admin: can manage users + full records CRUD

Inactive users cannot log in.

## API (high-level)

- `POST /auth/login` → JWT
- `GET /auth/me` → current user

- `GET /records` (Viewer/Analyst/Admin) + filters
- `POST /records` (Admin)
- `PATCH /records/:id` (Admin)
- `DELETE /records/:id` (Admin)

- `GET /dashboard/summary` (Viewer/Analyst/Admin)
- `GET /dashboard/trends` (Viewer/Analyst/Admin)

- `GET /users` (Admin)
- `POST /users` (Admin)
- `PATCH /users/:id` (Admin)

## Assumptions / Notes

- Amounts are stored as integer cents to avoid floating-point issues.
- Record `type` is one of `income | expense`.
- Filtering supports `type`, `category`, `startDate`, `endDate`, plus pagination (`page`, `pageSize`).

