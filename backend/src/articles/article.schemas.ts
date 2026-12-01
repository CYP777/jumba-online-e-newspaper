import { z } from "zod";
import { objectId, paginationQuery, slugSchema } from "../common/validation";
import { ARTICLE_STATUSES } from "./article.model";

/** Uploaded media path or an absolute http(s) URL. */
export const imageUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === "" || v.startsWith("/uploads/") || /^https?:\/\//.test(v), "Invalid image URL");

export const createArticleSchema = z.object({
  title: z.string().trim().min(1).max(250),
  slug: slugSchema.optional(),
  subtitle: z.string().trim().max(300).optional(),
  summary: z.string().trim().max(1000).optional(),
  content: z.string().max(500_000).optional(),
  featuredImage: imageUrl.optional(),
  categoryId: objectId,
});

export const updateArticleSchema = createArticleSchema.partial();

export const listArticlesQuery = paginationQuery.extend({
  q: z.string().trim().max(200).optional(),
  category: z.string().trim().max(200).optional(), // id or slug
  status: z.enum(ARTICLE_STATUSES).optional(),
  author: objectId.optional(),
  sort: z.enum(["latest", "popular", "updated"]).default("latest"),
  // "manage" = CMS listing (staff only); default = public published listing.
  view: z.enum(["public", "manage"]).default("public"),
  // Comma-separated ids, e.g. the reader's locally stored bookmarks.
  ids: z
    .string()
    .transform((v) => v.split(",").filter(Boolean))
    .pipe(z.array(objectId).max(100))
    .optional(),
});
