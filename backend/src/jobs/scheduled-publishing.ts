import { Article } from "../articles/article.model";
import { logger } from "../common/logger";
import { Edition } from "../editions/edition.model";
import { notifyUsers } from "../notifications/notification.service";

/**
 * Publishes every article whose scheduled time has passed. Idempotent: each update is
 * conditional on the article still being "scheduled", so concurrent runs cannot double-publish
 * and an article unpublished meanwhile is left alone.
 */
export const publishDueArticles = async (now = new Date()) => {
  const due = await Article.find({ status: "scheduled", scheduledAt: { $lte: now } })
    .select("_id title authorId scheduledAt")
    .limit(500)
    .lean();

  let published = 0;
  for (const article of due) {
    const result = await Article.updateOne(
      { _id: article._id, status: "scheduled", scheduledAt: article.scheduledAt },
      { $set: { status: "published", publishedAt: article.scheduledAt }, $unset: { scheduledAt: 1 } },
    );
    if (result.modifiedCount === 1) {
      published++;
      await notifyUsers([String(article.authorId)], {
        type: "article.published",
        message: `บทความ "${article.title}" เผยแพร่ตามเวลาที่ตั้งไว้แล้ว`,
        link: `/articles/${article._id}`,
      });
    }
  }
  if (published) logger.info("scheduled articles published", { count: published });
  return published;
};

/** Publishes every edition whose scheduled time has passed. Idempotent like publishDueArticles. */
export const publishDueEditions = async (now = new Date()) => {
  const due = await Edition.find({ status: "scheduled", scheduledAt: { $lte: now } })
    .select("_id scheduledAt")
    .limit(500)
    .lean();

  let published = 0;
  for (const edition of due) {
    const result = await Edition.updateOne(
      { _id: edition._id, status: "scheduled", scheduledAt: edition.scheduledAt },
      { $set: { status: "published", publishedAt: edition.scheduledAt }, $unset: { scheduledAt: 1 } },
    );
    published += result.modifiedCount;
  }
  if (published) logger.info("scheduled editions published", { count: published });
  return published;
};

export const publishDueContent = async () => ({
  articles: await publishDueArticles(),
  editions: await publishDueEditions(),
});
