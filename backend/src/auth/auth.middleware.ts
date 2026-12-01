import type { RequestHandler } from "express";
import { forbidden, unauthorized } from "../common/errors";
import type { Role } from "../common/roles";
import { User } from "../users/user.model";
import { verifyAccessToken } from "./tokens";

const bearer = (header?: string) => (header?.startsWith("Bearer ") ? header.slice(7) : undefined);

/**
 * Resolves the user from the access token. The user is re-read from the database so that
 * deactivation and role changes take effect immediately, not when the token expires.
 */
const resolveUser = async (authorization?: string) => {
  const token = bearer(authorization);
  if (!token) return undefined;
  const payload = verifyAccessToken(token);
  if (!payload) throw unauthorized("Invalid or expired access token");
  const user = await User.findById(payload.sub).select("role isActive").lean();
  if (!user || !user.isActive) throw unauthorized("Account is not active");
  return { id: String(user._id), role: user.role };
};

/** Requires a valid access token. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const user = await resolveUser(req.headers.authorization);
  if (!user) throw unauthorized();
  req.user = user;
  next();
};

/** Attaches the user when a valid token is present; anonymous requests pass through. */
export const optionalAuth: RequestHandler = async (req, _res, next) => {
  req.user = await resolveUser(req.headers.authorization).catch(() => undefined);
  next();
};

/** Requires authentication and one of the given roles. Use as `router.post(path, ...authorize("ADMIN"), handler)`. */
export const authorize = (...roles: Role[]): RequestHandler[] => [
  authenticate,
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) throw forbidden();
    next();
  },
];
