import { type InferSchemaType, Schema, model } from "mongoose";
import { withJson } from "../common/schema";

const pageSchema = new Schema(
  {
    editionId: { type: Schema.Types.ObjectId, ref: "Edition", required: true },
    pageNumber: { type: Number, required: true, min: 1 },
    title: { type: String, default: "", maxlength: 120 },
    imageUrl: { type: String, required: true },
    // Natural image size, used by clients to reserve the correct aspect ratio.
    imageWidth: { type: Number, min: 1 },
    imageHeight: { type: Number, min: 1 },
  },
  { collection: "newspaper_pages", timestamps: true, versionKey: false },
);

pageSchema.index({ editionId: 1, pageNumber: 1 }, { unique: true });

withJson(pageSchema);

export type PageDoc = InferSchemaType<typeof pageSchema>;
export const NewspaperPage = model("NewspaperPage", pageSchema);
