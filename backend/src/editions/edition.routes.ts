import { Router } from "express";
import { audit } from "../audit/audit.service";
import { authorize, optionalAuth } from "../auth/auth.middleware";
import { EDITORIAL_ROLES } from "../common/roles";
import { idParam } from "../common/validation";
import { createEditionSchema, listEditionsQuery, publishEditionSchema, updateEditionSchema } from "./edition.schemas";
import * as editions from "./edition.service";

export const editionRouter = Router();

editionRouter.get("/", optionalAuth, async (req, res) => {
  const result = await editions.listEditions(req.user, listEditionsQuery.parse(req.query));
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

editionRouter.get("/current", async (_req, res) => {
  res.json({ success: true, data: await editions.getCurrentEdition() });
});

editionRouter.get("/:id", optionalAuth, async (req, res) => {
  const id = idParam(req.params.id);
  res.json({ success: true, data: await editions.getEditionView(req.user, id, req.query.preview === "true") });
});

editionRouter.post("/", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const edition = await editions.createEdition(req.user!, createEditionSchema.parse(req.body));
  await audit(req, "edition.create", "edition", edition.id, { title: edition.title });
  res.status(201).json({ success: true, data: edition });
});

editionRouter.patch("/:id", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const id = idParam(req.params.id);
  const body = updateEditionSchema.parse(req.body);
  const edition = await editions.updateEdition(req.user, id, body);
  await audit(req, "edition.update", "edition", id, { fields: Object.keys(body) });
  res.json({ success: true, data: edition });
});

editionRouter.delete("/:id", ...authorize(...EDITORIAL_ROLES), async (req, res) => {
  const id = idParam(req.params.id);
  const edition = await editions.deleteEdition(req.user, id);
  await audit(req, "edition.delete", "edition", id, { title: edition.title });
  res.json({ success: true });
});

for (const action of ["publish", "archive"] as const) {
  editionRouter.post(`/:id/${action}`, ...authorize(...EDITORIAL_ROLES), async (req, res) => {
    const id = idParam(req.params.id);
    const body = action === "publish" ? publishEditionSchema.parse(req.body ?? {}) : {};
    const edition = await editions.setEditionStatus(req.user, id, action, body);
    await audit(req, `edition.${action}`, "edition", id, edition.scheduledAt ? { scheduledAt: edition.scheduledAt } : undefined);
    res.json({ success: true, data: edition });
  });
}
