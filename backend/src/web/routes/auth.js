import express from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getDb } from "../../storage/db.js";
import { ApiError } from "../errors.js";
import { signToken } from "../../auth/jwt.js";
import { requireAuth } from "../middleware/auth.js";

export const authRouter = express.Router();

authRouter.post("/login", (req, res, next) => {
  try {
    const body = z
      .object({
        email: z.string().email(),
        password: z.string().min(1),
      })
      .parse(req.body);

    const db = getDb();
    const user = db
      .prepare(
        "SELECT id, email, name, role, status, password_hash FROM users WHERE email = ?"
      )
      .get(body.email.toLowerCase());

    if (!user) throw new ApiError(401, "Invalid email or password");
    if (user.status !== "active") throw new ApiError(403, "User is inactive");

    const ok = bcrypt.compareSync(body.password, user.password_hash);
    if (!ok) throw new ApiError(401, "Invalid email or password");

    const token = signToken({ sub: user.id, role: user.role });
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
      },
    });
  } catch (e) {
    next(e);
  }
});

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

