import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { unauthorized } from "../common/errors";
import { isProduction } from "../config/env";
import { User } from "../users/user.model";
import { authenticate } from "./auth.middleware";
import * as authService from "./auth.service";

const REFRESH_COOKIE = "refresh_token";

const email = z.string().trim().toLowerCase().email().max(254);

const loginSchema = z.object({ email, password: z.string().min(1).max(128) });

const clientInfo = (req: Request) => ({ userAgent: req.get("user-agent")?.slice(0, 300), ip: req.ip });

const setRefreshCookie = (res: Response, token: string, expires: Date) =>
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: "/api/auth",
    expires,
  });

const sendSession = (
  res: Response,
  status: number,
  session: Awaited<ReturnType<typeof authService.login>>,
) => {
  setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
  res.status(status).json({ success: true, data: { user: session.user, accessToken: session.accessToken } });
};

// Staff-only authentication. There is no public sign-up: admins create editorial accounts.
export const authRouter = Router();

authRouter.post("/login", async (req, res) => {
  const body = loginSchema.parse(req.body);
  sendSession(res, 200, await authService.login(body, clientInfo(req)));
});

authRouter.post("/refresh", async (req, res) => {
  try {
    sendSession(res, 200, await authService.refresh(req.cookies?.[REFRESH_COOKIE], clientInfo(req)));
  } catch (error) {
    res.clearCookie(REFRESH_COOKIE, { path: "/api/auth" });
    throw error;
  }
});

authRouter.post("/logout", async (req, res) => {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, { path: "/api/auth" });
  res.json({ success: true });
});

authRouter.post("/password", authenticate, async (req, res) => {
  const body = z
    .object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(10, "Password must be at least 10 characters").max(128) })
    .parse(req.body);
  await authService.changePassword(req.user!.id, body.currentPassword, body.newPassword);
  res.clearCookie(REFRESH_COOKIE, { path: "/api/auth" });
  res.json({ success: true });
});

authRouter.get("/me", authenticate, async (req, res) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw unauthorized();
  res.json({ success: true, data: user });
});

