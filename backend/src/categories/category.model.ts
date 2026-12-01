import { type InferSchemaType, Schema, model } from "mongoose";
import { withJson } from "../common/schema";

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: "", maxlength: 500 },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { collection: "categories", timestamps: true, versionKey: false },
);

categorySchema.index({ isActive: 1, order: 1 });

withJson(categorySchema);

export type CategoryDoc = InferSchemaType<typeof categorySchema>;
export const Category = model("Category", categorySchema);
