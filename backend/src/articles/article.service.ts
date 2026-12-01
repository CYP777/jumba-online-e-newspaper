import { isValidObjectId, type QueryFilter, Types } from "mongoose";
import { Category } from "../categories/category.model";
import { badRequest, conflict, forbidden, notFound } from "../common/errors";
import type { Role } from "../common/roles";
import { sanitizeArticleHtml, stripHtml } from "../common/sanitize";
import { escapeRegex } from "../common/schema";
import { paginate, slugify } from "../common/validation";
import { Edition } from "../editions/edition.model";
import { Hotspot } from "../hotspots/hotspot.model";
import { assertCanDelete, assertCanEdit, canView, isEditorial, isStaff } from "./article.access";
import { Article, type ArticleDoc } from "./article.model";
import type { z } from "zod";
import type { createArticleSchema, listArticlesQuery, updateArticleSchema } from "./article.schemas";

type Actor = { id: string; role: Role } | undefined;

const POPULATE = [
  { path: "categoryId", select: "name slug" },
  { path: "authorId", select: "name" },
];

const ensureCategory = async (categoryId: string) => {
  if (!(await Category.exists({ _id: categoryId }))) throw badRequest("Category does not exist");
};

/** Generates a unique slug from the title, appending -2, -3 … on collision. */
const uniqueSlug = async (base: string, excludeId?: string) => {
  const root = slugify(base) || "article";
  for (let n = 1; n < 1000; n++) {
    const slug = n === 1 ? root : `${root}-${n}`;
    const taken = await Article.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) });
    if (!taken) return slug;
  }
  throw conflict("Could not generate a unique slug");
};

const cleanFields = <T extends Partial<z.infer<typeof createArticleSchema>>>(input: T): T => ({
  ...input,
  ...(input.subtitle !== undefined ? { subtitle: stripHtml(input.subtitle) } : {}),
  ...(input.summary !== undefined ? { summary: stripHtml(input.summary) } : {}),
  ...(input.content !== undefined ? { content: sanitizeArticleHtml(input.content) } : {}),
});

export const listArticles = async (actor: Actor, query: z.infer<typeof listArticlesQuery>) => {
  const filter: QueryFilter<ArticleDoc> = {};

  if (query.view === "manage") {
    if (!isStaff(actor)) throw forbidden();
    if (!isEditorial(actor)) filter.authorId = actor!.id; // authors only manage their own work
    else if (query.author) filter.authorId = query.author;
    if (query.status) filter.status = query.status;
  } else {
    filter.status = "published";
    filter.publishedAt = { $lte: new Date() };
  }

  if (query.ids) filter._id = { $in: query.ids };

  if (query.category) {
    const category = isValidObjectId(query.category)
      ? { _id: query.category }
      : await Category.findOne({ slug: query.category }).select("_id").lean();
    if (!category) return { items: [], pagination: paginate(query.page, query.limit, 0) };
    filter.categoryId = category._id;
  }

  if (query.q) {
    // Regex search: MongoDB text indexes do not tokenise Thai (no word spaces).
    const pattern = new RegExp(escapeRegex(query.q), "i");
    filter.$or = [{ title: pattern }, { subtitle: pattern }, { summary: pattern }];
  }

  const sort: Record<string, 1 | -1> =
    query.sort === "popular"
      ? { viewCount: -1, publishedAt: -1 }
      : query.sort === "updated" || query.view === "manage"
        ? { updatedAt: -1 }
        : { publishedAt: -1, _id: -1 };

  const [items, total] = await Promise.all([
    Article.find(filter)
      .select("-content")
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(POPULATE),
    Article.countDocuments(filter),
  ]);
  return { items, pagination: paginate(query.page, query.limit, total) };
};

export const getArticleForActor = async (actor: Actor, where: { id: string } | { slug: string }) => {
  const article = await Article.findOne("id" in where ? { _id: where.id } : { slug: where.slug });
  // Unauthorized and missing look the same, so unpublished articles are not discoverable.
  // Checked before populate: ownership compares the raw authorId.
  if (!article || !canView(actor, article)) throw notFound("Article");
  return article.populate(POPULATE);
};

export const createArticle = async (actor: NonNullable<Actor>, input: z.infer<typeof createArticleSchema>) => {
  await ensureCategory(input.categoryId);
  if (input.slug && (await Article.exists({ slug: input.slug }))) throw conflict("Slug is already used");
  const slug = input.slug ?? (await uniqueSlug(input.title));
  const article = await Article.create({
    ...cleanFields(input),
    slug,
    authorId: actor.id,
    status: "draft",
  });
  return article.populate(POPULATE);
};

export const updateArticle = async (
  actor: NonNullable<Actor>,
  id: string,
  input: z.infer<typeof updateArticleSchema>,
) => {
  const article = await Article.findById(id);
  if (!article) throw notFound("Article");
  assertCanEdit(actor, article);
  if (article.status === "archived") throw conflict("Archived articles cannot be edited");
  if (input.categoryId) await ensureCategory(input.categoryId);
  if (input.slug && (await Article.exists({ slug: input.slug, _id: { $ne: id } }))) {
    throw conflict("Slug is already used");
  }
  article.set(cleanFields(input));
  await article.save();
  return article.populate(POPULATE);
};

export const deleteArticle = async (actor: NonNullable<Actor>, id: string) => {
  const article = await Article.findById(id);
  if (!article) throw notFound("Article");
  assertCanDelete(actor, article);

  // Keep editions consistent: an article placed in an edition must be removed from it first.
  const objectId = new Types.ObjectId(id);
  if ((await Hotspot.exists({ articleId: objectId })) || (await Edition.exists({ articleIds: objectId }))) {
    throw conflict("Article is linked to a newspaper edition; remove it from the edition first");
  }
  await article.deleteOne();
  return article;
};
