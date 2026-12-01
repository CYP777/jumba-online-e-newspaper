import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { isPubliclyVisible } from "../articles/article.access";
import { Article } from "../articles/article.model";
import { objectId } from "../common/validation";
import { Edition } from "../editions/edition.model";
import { DailyStat } from "./daily-stat.model";

const viewSchema = z.discriminatedUnion("targetType", [
  z.object({ targetType: z.literal("article"), targetId: objectId }),
  z.object({ targetType: z.literal("edition"), targetId: objectId }),
  z.object({ targetType: z.literal("site"), targetId: z.literal("").default("") }),
]);

const viewLimiter = rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: "draft-8", legacyHeaders: false });

export const utcDay = (date = new Date()) => date.toISOString().slice(0, 10);

export const analyticsRouter = Router();

/** Public page-view beacon. Only views of publicly visible content are counted. */
analyticsRouter.post("/views", viewLimiter, async (req, res) => {
  const view = viewSchema.parse(req.body);
  if (view.targetType === "article") {
    const article = await Article.findById(view.targetId).select("status publishedAt authorId");
    if (!article || !isPubliclyVisible(article)) return res.status(204).end();
    await Article.updateOne({ _id: article._id }, { $inc: { viewCount: 1 } });
  } else if (view.targetType === "edition") {
    if (!(await Edition.exists({ _id: view.targetId, status: "published" }))) return res.status(204).end();
  }
  await DailyStat.updateOne(
    { day: utcDay(), targetType: view.targetType, targetId: view.targetId },
    { $inc: { views: 1 } },
    { upsert: true },
  );
  res.status(204).end();
});
