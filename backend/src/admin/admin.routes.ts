import { Router } from "express";
import { z } from "zod";
import { audit } from "../audit/audit.service";
import { AuditLog } from "../audit/audit-log.model";
import { authorize } from "../auth/auth.middleware";
import { ADMIN_ROLES, ROLES, STAFF_ROLES } from "../common/roles";
import { escapeRegex } from "../common/schema";
import { idParam, paginate, paginationQuery } from "../common/validation";
import { Settings } from "../settings/settings.model";
import { User } from "../users/user.model";
import { createUser, resetPassword, updateUser } from "../users/user.service";
import { getAnalytics, getDashboard } from "./dashboard.service";

const password = z.string().min(10, "Password must be at least 10 characters").max(128);

export const adminRouter = Router();

adminRouter.get("/dashboard", ...authorize(...STAFF_ROLES), async (_req, res) => {
  res.json({ success: true, data: await getDashboard() });
});

adminRouter.get("/analytics", ...authorize(...STAFF_ROLES), async (req, res) => {
  const { days } = z.object({ days: z.coerce.number().int().min(7).max(365).default(30) }).parse(req.query);
  res.json({ success: true, data: await getAnalytics(days) });
});

// Users: staff accounts only (readers have no accounts).
adminRouter.get("/users", ...authorize(...ADMIN_ROLES), async (req, res) => {
  const query = paginationQuery
    .extend({ q: z.string().trim().max(100).optional(), role: z.enum(ROLES).optional() })
    .parse(req.query);
  const filter = {
    ...(query.role ? { role: query.role } : {}),
    ...(query.q ? { $or: [{ name: new RegExp(escapeRegex(query.q), "i") }, { email: new RegExp(escapeRegex(query.q), "i") }] } : {}),
  };
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit),
    User.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, pagination: paginate(query.page, query.limit, total) });
});

adminRouter.post("/users", ...authorize(...ADMIN_ROLES), async (req, res) => {
  const body = z
    .object({
      email: z.string().trim().toLowerCase().email().max(254),
      name: z.string().trim().min(1).max(120),
      role: z.enum(ROLES),
      password,
    })
    .parse(req.body);
  const user = await createUser(req.user!, body);
  await audit(req, "user.create", "user", user.id, { email: user.email, role: user.role });
  res.status(201).json({ success: true, data: user });
});

adminRouter.patch("/users/:id", ...authorize(...ADMIN_ROLES), async (req, res) => {
  const id = idParam(req.params.id);
  const body = z
    .object({ name: z.string().trim().min(1).max(120).optional(), isActive: z.boolean().optional() })
    .parse(req.body);
  const user = await updateUser(req.user!, id, body);
  await audit(req, "user.update", "user", id, body);
  res.json({ success: true, data: user });
});

adminRouter.patch("/users/:id/role", ...authorize(...ADMIN_ROLES), async (req, res) => {
  const id = idParam(req.params.id);
  const { role } = z.object({ role: z.enum(ROLES) }).parse(req.body);
  const user = await updateUser(req.user!, id, { role });
  await audit(req, "user.role", "user", id, { role });
  res.json({ success: true, data: user });
});

adminRouter.post("/users/:id/password", ...authorize(...ADMIN_ROLES), async (req, res) => {
  const id = idParam(req.params.id);
  const body = z.object({ password }).parse(req.body);
  await resetPassword(req.user!, id, body.password);
  await audit(req, "user.password_reset", "user", id);
  res.json({ success: true });
});

// System settings (singleton).
const settingsSchema = z.object({
  siteName: z.string().trim().min(1).max(120),
  tagline: z.string().trim().max(200),
  contactEmail: z.union([z.literal(""), z.string().trim().email().max(200)]),
  articlesPerPage: z.number().int().min(1).max(100),
});

adminRouter.get("/settings", ...authorize(...ADMIN_ROLES), async (_req, res) => {
  const settings = await Settings.findOneAndUpdate({ key: "site" }, { $setOnInsert: { key: "site" } }, { upsert: true, new: true });
  res.json({ success: true, data: settings });
});

adminRouter.patch("/settings", ...authorize(...ADMIN_ROLES), async (req, res) => {
  const body = settingsSchema.partial().parse(req.body);
  const settings = await Settings.findOneAndUpdate({ key: "site" }, { $set: body }, { upsert: true, new: true, runValidators: true });
  await audit(req, "settings.update", "settings", "site", body);
  res.json({ success: true, data: settings });
});

adminRouter.get("/audit-logs", ...authorize(...ADMIN_ROLES), async (req, res) => {
  const query = paginationQuery
    .extend({ resourceType: z.string().trim().max(50).optional(), action: z.string().trim().max(80).optional() })
    .parse(req.query);
  const filter = {
    ...(query.resourceType ? { resourceType: query.resourceType } : {}),
    ...(query.action ? { action: new RegExp(`^${escapeRegex(query.action)}`) } : {}),
  };
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate({ path: "actorId", select: "name email" }),
    AuditLog.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, pagination: paginate(query.page, query.limit, total) });
});
