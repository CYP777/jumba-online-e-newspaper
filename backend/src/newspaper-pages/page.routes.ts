import { Router } from "express";
import type { Types } from "mongoose";
import { z } from "zod";
import { audit } from "../audit/audit.service";
import { authorize, optionalAuth } from "../auth/auth.middleware";
import { badRequest, conflict, notFound } from "../common/errors";
import { EDITORIAL_ROLES } from "../common/roles";
import { idParam, objectId } from "../common/validation";
import { loadEditableEdition, loadVisibleEdition } from "../editions/edition.access";
import { Hotspot } from "../hotspots/hotspot.model";
import { Media } from "../media/media.model";
import { NewspaperPage } from "./page.model";

const pageInput = z.object({
  imageUrl: z.string().trim().startsWith("/uploads/", "Choose an image from the media library").max(500),
  pageNumber: z.number().int().min(1).max(500).optional(),
  title: z.string().trim().max(120).optional(),
});

/** Page images must come from the media library, which also provides their dimensions. */
const imageDimensions = async (url: string) => {
  const media = await Media.findOne({ url }).select("width height").lean();
  if (!media) throw badRequest("Image is not in the media library");
  return { imageWidth: media.width, imageHeight: media.height };
};

/** Renumbers pages 1..n in the given order. Two phases avoid unique-index collisions. */
const renumber = async (editionId: Types.ObjectId, orderedIds: string[]) => {
  await NewspaperPage.bulkWrite(
    orderedIds.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { pageNumber: 10_000 + i } } })),
  );
  await NewspaperPage.bulkWrite(
    orderedIds.map((id, i) => ({ updateOne: { filter: { _id: id, editionId }, update: { pageNumber: i + 1 } } })),
  );
};

export const pageRouter = Router();

pageRouter.get("/editions/:id/pages", optionalAuth, async (req, res) => {
  const edition = await loadVisibleEdition(req.user, idParam(req.params.id));
  const pages = await NewspaperPage.find({ editionId: edition._id }).sort({ pageNumber: 1 });
  res.json({ success: true, data: pages });
});

pageRouter.post("/editions/:id/pages", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const edition = await loadEditableEdition(req.user, idParam(req.params.id));
  const body = pageInput.parse(req.body);
  const last = await NewspaperPage.findOne({ editionId: edition._id }).sort({ pageNumber: -1 }).select("pageNumber");
  const pageNumber = body.pageNumber ?? (last?.pageNumber ?? 0) + 1;
  if (await NewspaperPage.exists({ editionId: edition._id, pageNumber })) {
    throw conflict(`Page ${pageNumber} already exists`);
  }
  const page = await NewspaperPage.create({
    ...body,
    pageNumber,
    editionId: edition._id,
    ...(await imageDimensions(body.imageUrl)),
  });
  await audit(req, "page.create", "newspaper_page", page.id, { editionId: edition.id, pageNumber });
  res.status(201).json({ success: true, data: page });
});

// Reorder: body { pageIds: [...] } must list every page of the edition exactly once.
pageRouter.put("/editions/:id/pages/order", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const edition = await loadEditableEdition(req.user, idParam(req.params.id));
  const { pageIds } = z.object({ pageIds: z.array(objectId).min(1).max(500) }).parse(req.body);
  const existing = (await NewspaperPage.find({ editionId: edition._id }).select("_id").lean()).map((p) => String(p._id));
  if (existing.length !== pageIds.length || new Set(pageIds).size !== pageIds.length || !pageIds.every((id) => existing.includes(id))) {
    throw badRequest("pageIds must list every page of the edition exactly once");
  }
  await renumber(edition._id, pageIds);
  await audit(req, "page.reorder", "edition", edition.id);
  res.json({ success: true, data: await NewspaperPage.find({ editionId: edition._id }).sort({ pageNumber: 1 }) });
});

pageRouter.patch("/pages/:id", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const page = await NewspaperPage.findById(idParam(req.params.id));
  if (!page) throw notFound("Page");
  await loadEditableEdition(req.user, String(page.editionId));
  const body = pageInput.partial().parse(req.body);
  if (body.pageNumber && body.pageNumber !== page.pageNumber) {
    if (await NewspaperPage.exists({ editionId: page.editionId, pageNumber: body.pageNumber })) {
      throw conflict(`Page ${body.pageNumber} already exists; use reorder instead`);
    }
  }
  page.set({ ...body, ...(body.imageUrl ? await imageDimensions(body.imageUrl) : {}) });
  await page.save();
  await audit(req, "page.update", "newspaper_page", page.id, { fields: Object.keys(body) });
  res.json({ success: true, data: page });
});

pageRouter.delete("/pages/:id", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const page = await NewspaperPage.findById(idParam(req.params.id));
  if (!page) throw notFound("Page");
  const edition = await loadEditableEdition(req.user, String(page.editionId));
  await Hotspot.deleteMany({ pageId: page._id });
  await page.deleteOne();
  const remaining = await NewspaperPage.find({ editionId: edition._id }).sort({ pageNumber: 1 }).select("_id").lean();
  if (remaining.length) await renumber(edition._id, remaining.map((p) => String(p._id)));
  await audit(req, "page.delete", "newspaper_page", page.id, { editionId: edition.id });
  res.json({ success: true });
});
