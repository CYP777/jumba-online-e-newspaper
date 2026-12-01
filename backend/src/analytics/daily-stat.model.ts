import { type InferSchemaType, Schema, model } from "mongoose";
import { withJson } from "../common/schema";

/** Page views aggregated per day and target, incremented with $inc (no per-hit documents). */
const dailyStatSchema = new Schema(
  {
    day: { type: String, required: true }, // YYYY-MM-DD (UTC)
    targetType: { type: String, enum: ["article", "edition", "site"], required: true },
    targetId: { type: String, default: "" },
    views: { type: Number, default: 0 },
  },
  { collection: "analytics_daily", timestamps: true, versionKey: false },
);

dailyStatSchema.index({ day: 1, targetType: 1, targetId: 1 }, { unique: true });

withJson(dailyStatSchema);

export type DailyStatDoc = InferSchemaType<typeof dailyStatSchema>;
export const DailyStat = model("DailyStat", dailyStatSchema);
