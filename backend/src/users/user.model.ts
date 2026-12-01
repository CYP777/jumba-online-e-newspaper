import { type InferSchemaType, Schema, model } from "mongoose";
import { ROLES } from "../common/roles";
import { withJson } from "../common/schema";

const refreshSessionSchema = new Schema(
  {
    // SHA-256 of the refresh token's jti; the raw token is never stored.
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    userAgent: String,
    ip: String,
  },
  { _id: false, timestamps: { createdAt: true, updatedAt: false } },
);

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: "AUTHOR", index: true },
    isActive: { type: Boolean, default: true },
    lastLoginAt: Date,
    refreshSessions: { type: [refreshSessionSchema], default: [], select: false },
  },
  { collection: "users", timestamps: true, versionKey: false },
);

withJson(userSchema, ["passwordHash", "refreshSessions"]);

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model("User", userSchema);
