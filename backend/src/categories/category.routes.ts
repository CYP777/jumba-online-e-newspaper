import { Router } from "express";
import { z } from "zod";
import { Article } from "../articles/article.model";
import { audit } from "../audit/audit.service";
import { authorize, optionalAuth } from "../auth/auth.middleware";
import { conflict, notFound } from "../common/errors";
import { EDITORIAL_ROLES, STAFF_ROLES } from "../common/roles";
import { idParam, slugSchema, slugify } from "../common/validation";
import { Category } from "./category.model";

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: slugSchema.optional(),
  description: z.string().trim().max(500).optional(),
  order: z.number().int().min(0).max(10_000).optional(),
  isActive: z.boolean().optional(),
});
const updateSchema = createSchema.partial();

export const categoryRouter = Router();

// Public: active categories. Staff may pass ?all=true to include inactive ones.
categoryRouter.get("/", optionalAuth, async (req, res) => {
  const includeInactive = req.query.all === "true" && !!req.user && STAFF_ROLES.includes(req.user.role);
  const categories = await Category.find(includeInactive ? {} : { isActive: true }).sort({ order: 1, name: 1 });
  res.json({ success: true, data: categories });
});

categoryRouter.post("/", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const body = createSchema.parse(req.body);
  const slug = body.slug ?? slugify(body.name);
  if (await Category.exists({ slug })) throw conflict("Category slug already exists");
  const category = await Category.create({ ...body, slug });
  await audit(req, "category.create", "category", category.id, { name: category.name });
  res.status(201).json({ success: true, data: category });
});

categoryRouter.patch("/:id", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const id = idParam(req.params.id);
  const body = updateSchema.parse(req.body);
  if (body.slug && (await Category.exists({ slug: body.slug, _id: { $ne: id } }))) {
    throw conflict("Category slug already exists");
  }
  const category = await Category.findByIdAndUpdate(id, body, { new: true, runValidators: true });
  if (!category) throw notFound("Category");
  await audit(req, "category.update", "category", id, body);
  res.json({ success: true, data: category });
});

categoryRouter.delete("/:id", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const id = idParam(req.params.id);
  // Articles require a category; refuse instead of leaving them orphaned.
  if (await Article.exists({ categoryId: id })) {
    throw conflict("Category is used by articles; reassign them or deactivate the category instead");
  }
  const category = await Category.findByIdAndDelete(id);
  if (!category) throw notFound("Category");
  await audit(req, "category.delete", "category", id, { name: category.name });
  res.json({ success: true });
});
