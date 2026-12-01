import { createHash, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import type { Role } from "../common/roles";
import { durationToMs, env } from "../config/env";

type AccessPayload = { sub: string; role: Role; type: "access" };
type RefreshPayload = { sub: string; jti: string; type: "refresh" };

const ISSUER = "jumba-online";

export const signAccessToken = (userId: string, role: Role) =>
  jwt.sign({ sub: userId, role, type: "access" } satisfies AccessPayload, env.JWT_ACCESS_SECRET, {
    expiresIn: Math.floor(durationToMs(env.JWT_ACCESS_TTL) / 1000),
    issuer: ISSUER,
    algorithm: "HS256",
  });

export const signRefreshToken = (userId: string) => {
  const jti = randomUUID();
  const token = jwt.sign({ sub: userId, jti, type: "refresh" } satisfies RefreshPayload, env.JWT_REFRESH_SECRET, {
    expiresIn: Math.floor(durationToMs(env.JWT_REFRESH_TTL) / 1000),
    issuer: ISSUER,
    algorithm: "HS256",
  });
  return { token, jti, expiresAt: new Date(Date.now() + durationToMs(env.JWT_REFRESH_TTL)) };
};

const verify = <T extends { type: string }>(token: string, secret: string, type: T["type"]): T | null => {
  try {
    const payload = jwt.verify(token, secret, { issuer: ISSUER, algorithms: ["HS256"] }) as T;
    return payload.type === type ? payload : null;
  } catch {
    return null;
  }
};

export const verifyAccessToken = (token: string) =>
  verify<AccessPayload>(token, env.JWT_ACCESS_SECRET, "access");
export const verifyRefreshToken = (token: string) =>
  verify<RefreshPayload>(token, env.JWT_REFRESH_SECRET, "refresh");

export const hashTokenId = (jti: string) => createHash("sha256").update(jti).digest("hex");
