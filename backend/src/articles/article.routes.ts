import { Router } from "express";
import { audit } from "../audit/audit.service";
import { authorize, optionalAuth } from "../auth/auth.middleware";
import { STAFF_ROLES } from "../common/roles";
import { idParam, slugSchema } from "../common/validation";
import { createArticleSchema, listArticlesQuery, updateArticleSchema } from "./article.schemas";
import * as articles from "./article.service";
import { runWorkflowAction, WORKFLOW_ACTIONS, workflowBodySchema } from "./article.workflow";

export const articleRouter = Router();

articleRouter.get("/", optionalAuth, async (req, res) => {
  const result = await articles.listArticles(req.user, listArticlesQuery.parse(req.query));
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

articleRouter.get("/slug/:slug", optionalAuth, async (req, res) => {
  const slug = slugSchema.parse(req.params.slug);
  res.json({ success: true, data: await articles.getArticleForActor(req.user, { slug }) });
});

articleRouter.get("/:id", optionalAuth, async (req, res) => {
  const id = idParam(req.params.id);
  res.json({ success: true, data: await articles.getArticleForActor(req.user, { id }) });
});

articleRouter.post("/", ...authorize(...STAFF_ROLES), async (req, res) => {
  const article = await articles.createArticle(req.user!, createArticleSchema.parse(req.body));
  await audit(req, "article.create", "article", article.id, { title: article.title });
  res.status(201).json({ success: true, data: article });
});

articleRouter.patch("/:id", ...authorize(...STAFF_ROLES), async (req, res) => {
  const id = idParam(req.params.id);
  const body = updateArticleSchema.parse(req.body);
  const article = await articles.updateArticle(req.user!, id, body);
  await audit(req, "article.update", "article", id, { fields: Object.keys(body) });
  res.json({ success: true, data: article });
});

articleRouter.delete("/:id", ...authorize(...STAFF_ROLES), async (req, res) => {
  const id = idParam(req.params.id);
  const article = await articles.deleteArticle(req.user!, id);
  await audit(req, "article.delete", "article", id, { title: article.title, status: article.status });
  res.json({ success: true });
});

// POST /api/articles/:id/{submit|approve|reject|publish|unpublish|archive}
for (const action of WORKFLOW_ACTIONS) {
  articleRouter.post(`/:id/${action}`, ...authorize(...STAFF_ROLES), async (req, res) => {
    const id = idParam(req.params.id);
    const body = workflowBodySchema.parse(req.body ?? {});
    const article = await runWorkflowAction(req.user!, id, action, body);
    await audit(req, `article.${action}`, "article", id, { status: article.status, ...body });
    res.json({ success: true, data: article });
  });
}
