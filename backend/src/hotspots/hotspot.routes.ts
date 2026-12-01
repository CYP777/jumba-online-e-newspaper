import { Router } from "express";
import { z } from "zod";
import { Article } from "../articles/article.model";
import { audit } from "../audit/audit.service";
import { authorize, optionalAuth } from "../auth/auth.middleware";
import { badRequest, notFound } from "../common/errors";
import { EDITORIAL_ROLES, type Role } from "../common/roles";
import { idParam, objectId } from "../common/validation";
import { isPubliclyVisible } from "../articles/article.access";
import { canManageEditions, loadEditableEdition, loadVisibleEdition } from "../editions/edition.access";
import { Edition } from "../editions/edition.model";
import { NewspaperPage } from "../newspaper-pages/page.model";
import { Hotspot } from "./hotspot.model";

const pct = z.number().min(0).max(100);
const box = z.object({ x: pct, y: pct, width: pct.min(0.5), height: pct.min(0.5) });
const withinPage = (b: { x?: number; y?: number; width?: number; height?: number }) =>
  (b.x ?? 0) + (b.width ?? 0) <= 100.0001 && (b.y ?? 0) + (b.height ?? 0) <= 100.0001;

const hotspotInput = box
  .extend({ articleId: objectId, label: z.string().trim().max(200).optional() })
  .refine(withinPage, "Hotspot must stay within the page (x + width ≤ 100, y + height ≤ 100)");
const hotspotPatch = box
  .partial()
  .extend({ articleId: objectId.optional(), label: z.string().trim().max(200).optional() });

const loadPageForEdit = async (actor: { id: string; role: Role } | undefined, pageId: string) => {
  const page = await NewspaperPage.findById(pageId);
  if (!page) throw notFound("Page");
  const edition = await loadEditableEdition(actor, String(page.editionId));
  return { page, edition };
};

const assertArticles = async (ids: string[]) => {
  const unique = [...new Set(ids)];
  if ((await Article.countDocuments({ _id: { $in: unique } })) !== unique.length) {
    throw badRequest("Linked article does not exist");
  }
};

/** Linking an article to a hotspot also places it in the edition's article list. */
const addToEdition = (editionId: unknown, articleIds: string[]) =>
  Edition.updateOne({ _id: editionId }, { $addToSet: { articleIds: { $each: articleIds } } });

export const hotspotRouter = Router();

hotspotRouter.get("/pages/:id/hotspots", optionalAuth, async (req, res) => {
  const page = await NewspaperPage.findById(idParam(req.params.id));
  if (!page) throw notFound("Page");
  await loadVisibleEdition(req.user, String(page.editionId));
  let hotspots = await Hotspot.find({ pageId: page._id }).populate({ path: "articleId", select: "title slug status publishedAt" });
  if (!canManageEditions(req.user)) {
    hotspots = hotspots.filter((h) => h.articleId && isPubliclyVisible(h.articleId as never));
  }
  res.json({ success: true, data: hotspots });
});

hotspotRouter.post("/pages/:id/hotspots", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const { page, edition } = await loadPageForEdit(req.user, idParam(req.params.id));
  const body = hotspotInput.parse(req.body);
  await assertArticles([body.articleId]);
  const hotspot = await Hotspot.create({ ...body, pageId: page._id, editionId: edition._id });
  await addToEdition(edition._id, [body.articleId]);
  await audit(req, "hotspot.create", "hotspot", hotspot.id, { pageId: page.id, articleId: body.articleId });
  res.status(201).json({ success: true, data: hotspot });
});

// Replace all hotspots of a page in one save (used by the visual editor).
hotspotRouter.put("/pages/:id/hotspots", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const { page, edition } = await loadPageForEdit(req.user, idParam(req.params.id));
  const { hotspots } = z.object({ hotspots: z.array(hotspotInput).max(200) }).parse(req.body);
  await assertArticles(hotspots.map((h) => h.articleId));

  // Insert the new set first so a failure leaves the old hotspots intact.
  const created = await Hotspot.insertMany(hotspots.map((h) => ({ ...h, pageId: page._id, editionId: edition._id })));
  await Hotspot.deleteMany({ pageId: page._id, _id: { $nin: created.map((h) => h._id) } });
  if (hotspots.length) await addToEdition(edition._id, hotspots.map((h) => h.articleId));
  await audit(req, "hotspot.replace", "newspaper_page", page.id, { count: created.length });
  res.json({ success: true, data: created });
});

hotspotRouter.patch("/hotspots/:id", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const hotspot = await Hotspot.findById(idParam(req.params.id));
  if (!hotspot) throw notFound("Hotspot");
  await loadEditableEdition(req.user, String(hotspot.editionId));
  const body = hotspotPatch.parse(req.body);
  if (body.articleId) await assertArticles([body.articleId]);
  hotspot.set(body);
  await hotspot.save(); // model validator enforces the combined bounds
  if (body.articleId) await addToEdition(hotspot.editionId, [body.articleId]);
  await audit(req, "hotspot.update", "hotspot", hotspot.id, { fields: Object.keys(body) });
  res.json({ success: true, data: hotspot });
});

hotspotRouter.delete("/hotspots/:id", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const hotspot = await Hotspot.findById(idParam(req.params.id));
  if (!hotspot) throw notFound("Hotspot");
  await loadEditableEdition(req.user, String(hotspot.editionId));
  await hotspot.deleteOne();
  await audit(req, "hotspot.delete", "hotspot", hotspot.id);
  res.json({ success: true });
});
