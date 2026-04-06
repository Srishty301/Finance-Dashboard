import { verifyToken } from "../../auth/jwt.js";
import { ApiError } from "../errors.js";
import { getDb } from "../../storage/db.js";

export function requireAuth(req, res, next) {
  const auth = req.headers.authorization || "";
  const [scheme, token] = auth.split(" ");
  if (scheme !== "Bearer" || !token) return next(new ApiError(401, "Missing token"));

  const decoded = verifyToken(token);
  const db = getDb();
  const user = db
    .prepare(
      "SELECT id, email, name, role, status, created_at FROM users WHERE id = ?"
    )
    .get(decoded.sub);

  if (!user) return next(new ApiError(401, "User not found"));
  if (user.status !== "active") return next(new ApiError(403, "User is inactive"));

  req.user = user;
  return next();
}

export function requireRole(...roles) {
  const allowed = new Set(roles);
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(500, "Auth middleware not applied"));
    if (!allowed.has(req.user.role)) return next(new ApiError(403, "Forbidden"));
    return next();
  };
}

