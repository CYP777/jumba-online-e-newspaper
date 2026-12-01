import { type InferSchemaType, Schema, model } from "mongoose";
import { withJson } from "../common/schema";

export const ARTICLE_STATUSES = ["draft", "pending", "published", "scheduled", "archived"] as const;

export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

const articleSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 250 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    subtitle: { type: String, default: "", maxlength: 300 },
    summary: { type: String, default: "", maxlength: 1000 },
    // Sanitized HTML produced by the rich-text editor.
    content: { type: String, default: "" },
    featuredImage: { type: String, default: "" },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ARTICLE_STATUSES, default: "draft" },
    publishedAt: Date,
    // When status is "scheduled", the time the worker will publish it.
    scheduledAt: Date,
    submittedAt: Date,
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
    reviewNote: { type: String, default: "" },
    viewCount: { type: Number, default: 0 },
  },
  { collection: "articles", timestamps: true, versionKey: false },
);

articleSchema.index({ status: 1, publishedAt: -1 });
articleSchema.index({ categoryId: 1, status: 1, publishedAt: -1 });
articleSchema.index({ authorId: 1, updatedAt: -1 });
articleSchema.index({ status: 1, viewCount: -1 });
articleSchema.index({ status: 1, scheduledAt: 1 });

withJson(articleSchema);

export type ArticleDoc = InferSchemaType<typeof articleSchema>;
export const Article = model("Article", articleSchema);
