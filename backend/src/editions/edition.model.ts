import { type InferSchemaType, Schema, model } from "mongoose";
import { withJson } from "../common/schema";

export const EDITION_STATUSES = ["draft", "scheduled", "published", "archived"] as const;

export type EditionStatus = (typeof EDITION_STATUSES)[number];

const editionSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    // Publication date, stored as midnight UTC of the calendar day. One edition per day.
    editionDate: { type: Date, required: true, unique: true },
    editionNumber: { type: Number, min: 1 },
    status: { type: String, enum: EDITION_STATUSES, default: "draft" },
    publishedAt: Date,
    // When status is "scheduled", the time the worker will publish it.
    scheduledAt: Date,
    // Ordered article references (positions within the edition). Content is never copied here.
    articleIds: [{ type: Schema.Types.ObjectId, ref: "Article" }],
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { collection: "editions", timestamps: true, versionKey: false },
);

editionSchema.index({ status: 1, editionDate: -1 });
editionSchema.index({ status: 1, scheduledAt: 1 });

withJson(editionSchema);

export type EditionDoc = InferSchemaType<typeof editionSchema>;
export const Edition = model("Edition", editionSchema);
