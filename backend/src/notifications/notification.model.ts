import { type InferSchemaType, Schema, model } from "mongoose";
import { withJson } from "../common/schema";

const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, required: true },
    message: { type: String, required: true, maxlength: 500 },
    link: { type: String, default: "" },
    readAt: Date,
  },
  { collection: "notifications", timestamps: true, versionKey: false },
);

notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });

withJson(notificationSchema);

export type NotificationDoc = InferSchemaType<typeof notificationSchema>;
export const Notification = model("Notification", notificationSchema);
