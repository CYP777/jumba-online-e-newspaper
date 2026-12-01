import { rateLimit } from "express-rate-limit";

const handler = (message: string) => ({
  standardHeaders: "draft-8" as const,
  legacyHeaders: false,
  message: { success: false, error: { code: "RATE_LIMITED", message } },
});

/** General API limit per IP. */
export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  ...handler("Too many requests, please slow down"),
});

/** Strict limit for credential endpoints to slow down brute-force attempts. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 30,
  skip: (req) => req.path === "/me" || req.path === "/refresh",
  ...handler("Too many authentication attempts, try again later"),
});
