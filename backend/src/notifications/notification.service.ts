import { logger } from "../common/logger";
import { EDITORIAL_ROLES } from "../common/roles";
import { User } from "../users/user.model";
import { Notification } from "./notification.model";

type Payload = { type: string; message: string; link?: string };

/** Best-effort: notification failures never fail the action that triggered them. */
export const notifyUsers = async (userIds: string[], payload: Payload) => {
  if (userIds.length === 0) return;
  try {
    await Notification.insertMany(userIds.map((userId) => ({ userId, ...payload })));
  } catch (error) {
    logger.error("notification write failed", { type: payload.type, error: String(error) });
  }
};

export const notifyEditors = async (payload: Payload, exceptUserId?: string) => {
  const editors = await User.find({ role: { $in: EDITORIAL_ROLES }, isActive: true }).select("_id").lean();
  await notifyUsers(
    editors.map((u) => String(u._id)).filter((id) => id !== exceptUserId),
    payload,
  );
};
