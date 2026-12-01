import { Router } from "express";
import { authenticate } from "../auth/auth.middleware";
import { notFound } from "../common/errors";
import { idParam, paginate, paginationQuery } from "../common/validation";
import { Notification } from "./notification.model";

export const notificationRouter = Router();
notificationRouter.use(authenticate);

notificationRouter.get("/", async (req, res) => {
  const { page, limit } = paginationQuery.parse(req.query);
  const filter = { userId: req.user!.id };
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, readAt: null }),
  ]);
  res.json({ success: true, data: items, unread, pagination: paginate(page, limit, total) });
});

notificationRouter.post("/read-all", async (req, res) => {
  await Notification.updateMany({ userId: req.user!.id, readAt: null }, { readAt: new Date() });
  res.json({ success: true });
});

notificationRouter.post("/:id/read", async (req, res) => {
  const id = idParam(req.params.id);
  // Scoped to the owner so users cannot touch other users' notifications.
  const n = await Notification.findOneAndUpdate({ _id: id, userId: req.user!.id }, { readAt: new Date() }, { new: true });
  if (!n) throw notFound("Notification");
  res.json({ success: true, data: n });
});
