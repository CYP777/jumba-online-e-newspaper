import { type InferSchemaType, Schema, model } from "mongoose";
import { withJson } from "../common/schema";

/** Singleton document (key "site") holding editable system configuration. */
const settingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "site" },
    siteName: { type: String, default: "Jumbaa Online", maxlength: 120 },
    tagline: { type: String, default: "", maxlength: 200 },
    contactEmail: { type: String, default: "", maxlength: 200 },
    articlesPerPage: { type: Number, default: 12, min: 1, max: 100 },
  },
  { collection: "settings", timestamps: true, versionKey: false },
);

withJson(settingsSchema);

export type SettingsDoc = InferSchemaType<typeof settingsSchema>;
export const Settings = model("Settings", settingsSchema);
