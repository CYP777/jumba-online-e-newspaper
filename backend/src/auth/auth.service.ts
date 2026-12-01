import argon2 from "argon2";
import { forbidden, unauthorized } from "../common/errors";
import { ROLES } from "../common/roles";
import { logger } from "../common/logger";
import { User } from "../users/user.model";
import { hashTokenId, signAccessToken, signRefreshToken, verifyRefreshToken } from "./tokens";

const MAX_SESSIONS = 10;
// Verified against when the email is unknown so login timing does not reveal which emails exist.
const DUMMY_HASH = argon2.hash("timing-equaliser-password");

type ClientInfo = { userAgent?: string; ip?: string };

export const hashPassword = (password: string) => argon2.hash(password, { type: argon2.argon2id });

const issueTokens = async (userId: string, role: Parameters<typeof signAccessToken>[1], client: ClientInfo) => {
  const refresh = signRefreshToken(userId);
  // Store the new session, drop expired ones and keep only the newest MAX_SESSIONS.
  await User.updateOne({ _id: userId }, { $pull: { refreshSessions: { expiresAt: { $lte: new Date() } } } });
  await User.updateOne(
    { _id: userId },
    {
      $push: {
        refreshSessions: {
          $each: [{ tokenHash: hashTokenId(refresh.jti), expiresAt: refresh.expiresAt, ...client }],
          $slice: -MAX_SESSIONS,
        },
      },
    },
  );
  return {
    accessToken: signAccessToken(userId, role),
    refreshToken: refresh.token,
    refreshExpiresAt: refresh.expiresAt,
  };
};

export const login = async (input: { email: string; password: string }, client: ClientInfo) => {
  const user = await User.findOne({ email: input.email.toLowerCase() }).select("+passwordHash");
  const valid = await argon2.verify(user?.passwordHash ?? (await DUMMY_HASH), input.password);
  if (!user || !valid) throw unauthorized("Invalid email or password");
  if (!user.isActive) throw forbidden("Account is disabled");
  // Legacy accounts with a removed role (e.g. READER) may not sign in to the CMS.
  if (!(ROLES as readonly string[]).includes(user.role)) throw forbidden("This account has no editorial access");

  user.lastLoginAt = new Date();
  await user.save();
  const tokens = await issueTokens(user.id, user.role, client);
  return { user: user.toJSON(), ...tokens };
};

/** Rotates a refresh token. Presenting an already-used token revokes every session of that user. */
export const refresh = async (token: string | undefined, client: ClientInfo) => {
  const payload = token ? verifyRefreshToken(token) : null;
  if (!payload) throw unauthorized("Invalid or expired refresh token");

  const tokenHash = hashTokenId(payload.jti);
  // Atomically consume the session so a token can be used only once.
  const user = await User.findOneAndUpdate(
    { _id: payload.sub, "refreshSessions.tokenHash": tokenHash },
    { $pull: { refreshSessions: { tokenHash } } },
  );

  if (!user) {
    await User.updateOne({ _id: payload.sub }, { $set: { refreshSessions: [] } });
    logger.warn("refresh token reuse detected; all sessions revoked", { userId: payload.sub, ip: client.ip });
    throw unauthorized("Refresh token is no longer valid");
  }
  if (!user.isActive) throw forbidden("Account is disabled");

  const tokens = await issueTokens(user.id, user.role, client);
  return { user: user.toJSON(), ...tokens };
};

export const logout = async (token: string | undefined) => {
  const payload = token ? verifyRefreshToken(token) : null;
  if (!payload) return;
  await User.updateOne(
    { _id: payload.sub },
    { $pull: { refreshSessions: { tokenHash: hashTokenId(payload.jti) } } },
  );
};

/** Changes the user's own password and signs out every session (including this one). */
export const changePassword = async (userId: string, currentPassword: string, newPassword: string) => {
  const user = await User.findById(userId).select("+passwordHash");
  if (!user || !(await argon2.verify(user.passwordHash, currentPassword))) {
    throw unauthorized("Current password is incorrect");
  }
  user.passwordHash = await hashPassword(newPassword);
  user.set("refreshSessions", []);
  await user.save();
};
