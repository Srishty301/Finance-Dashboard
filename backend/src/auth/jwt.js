import jwt from "jsonwebtoken";
import { ApiError } from "../web/errors.js";

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  return secret;
}

export function signToken(payload) {
  const expiresIn = process.env.JWT_EXPIRES_IN || "2h";
  return jwt.sign(payload, getSecret(), { expiresIn });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, getSecret());
  } catch {
    throw new ApiError(401, "Invalid or expired token");
  }
}

