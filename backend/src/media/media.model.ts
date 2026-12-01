import { type InferSchemaType, Schema, model } from "mongoose";
import { withJson } from "../common/schema";

const mediaSchema = new Schema(
  {
    // File name on disk (random, server-generated). The binary lives in UPLOAD_DIR, not MongoDB.
    filename: { type: String, required: true, unique: true },
    originalName: { type: String, required: true, maxlength: 255 },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    width: Number,
    height: Number,
    url: { type: String, required: true },
    alt: { type: String, default: "", maxlength: 300 },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { collection: "media", timestamps: true, versionKey: false },
);

mediaSchema.index({ createdAt: -1 });

withJson(mediaSchema);

export type MediaDoc = InferSchemaType<typeof mediaSchema>;
export const Media = model("Media", mediaSchema);
