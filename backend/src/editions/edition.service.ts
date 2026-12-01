import type { QueryFilter } from "mongoose";
import type { z } from "zod";
import { Article } from "../articles/article.model";
import { isPubliclyVisible } from "../articles/article.access";
import { badRequest, conflict, forbidden, notFound } from "../common/errors";
import type { Role } from "../common/roles";
import { paginate } from "../common/validation";
import { Hotspot } from "../hotspots/hotspot.model";
import { NewspaperPage } from "../newspaper-pages/page.model";
import { canManageEditions, loadEditableEdition, loadVisibleEdition, todayEditionDate } from "./edition.access";
import { Edition, type EditionDoc } from "./edition.model";
import type { createEditionSchema, listEditionsQuery, publishEditionSchema, updateEditionSchema } from "./edition.schemas";

type Actor = { id: string; role: Role } | undefined;

const ARTICLE_CARD_FIELDS = "title slug subtitle summary featuredImage categoryId status publishedAt";

const minDate = (a: Date | undefined, b: Date) => (a && a < b ? a : b);

export const listEditions = async (actor: Actor, query: z.infer<typeof listEditionsQuery>) => {
  const filter: QueryFilter<EditionDoc> = {};
  if (query.view === "manage") {
    if (!canManageEditions(actor)) throw forbidden();
    if (query.status) filter.status = query.status;
  } else {
    filter.status = "published";
  }
  // Readers never see editions dated after today (Thailand time), even if published early.
  const maxDate = query.view === "manage" ? query.to : minDate(query.to, todayEditionDate());
  if (query.from || maxDate) {
    filter.editionDate = { ...(query.from ? { $gte: query.from } : {}), ...(maxDate ? { $lte: maxDate } : {}) };
  }

  const [editions, total] = await Promise.all([
    Edition.find(filter)
      .select("-articleIds")
      .sort({ editionDate: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Edition.countDocuments(filter),
  ]);

  // Attach the front page (page 1) thumbnail and page count for archive listings.
  const ids = editions.map((e) => e._id);
  const pages = await NewspaperPage.find({ editionId: { $in: ids } })
    .select("editionId pageNumber imageUrl imageWidth imageHeight")
    .sort({ pageNumber: 1 })
    .lean();
  const items = editions.map((e) => {
    const own = pages.filter((p) => String(p.editionId) === String(e._id));
    const front = own[0];
    const { _id, ...rest } = e;
    return {
      id: String(_id),
      ...rest,
      pageCount: own.length,
      frontPage: front
        ? { imageUrl: front.imageUrl, imageWidth: front.imageWidth, imageHeight: front.imageHeight }
        : null,
    };
  });
  return { items, pagination: paginate(query.page, query.limit, total) };
};

/**
 * Full edition for rendering: pages, hotspots and linked article summaries.
 * Readers only receive hotspots/articles that are publicly visible; editors previewing
 * (`preview`) receive everything, with each article's status, to check before publishing.
 */
export const buildEditionView = async (edition: InstanceType<typeof Edition>, preview: boolean) => {
  const [pages, hotspots] = await Promise.all([
    NewspaperPage.find({ editionId: edition._id }).sort({ pageNumber: 1 }),
    Hotspot.find({ editionId: edition._id }),
  ]);

  const articleIds = [...new Set([...edition.articleIds.map(String), ...hotspots.map((h) => String(h.articleId))])];
  const articles = await Article.find({ _id: { $in: articleIds } })
    .select(ARTICLE_CARD_FIELDS)
    .populate({ path: "categoryId", select: "name slug" });
  const visible = new Map(
    articles.filter((a) => preview || isPubliclyVisible(a)).map((a) => [a.id as string, a.toJSON()]),
  );

  return {
    ...edition.toJSON(),
    articleIds: edition.articleIds.map(String).filter((id) => visible.has(id)),
    pages: pages.map((page) => ({
      ...page.toJSON(),
      hotspots: hotspots
        .filter((h) => String(h.pageId) === page.id && visible.has(String(h.articleId)))
        .map((h) => h.toJSON()),
    })),
    articles: [...visible.values()],
  };
};

export const getEditionView = async (actor: Actor, id: string, preview: boolean) => {
  const edition = await loadVisibleEdition(actor, id);
  return buildEditionView(edition, preview && canManageEditions(actor));
};

/** The latest published edition dated today or earlier (Thailand time). */
export const getCurrentEdition = async () => {
  const edition = await Edition.findOne({ status: "published", editionDate: { $lte: todayEditionDate() } }).sort({
    editionDate: -1,
  });
  if (!edition) throw notFound("Published edition");
  return buildEditionView(edition, false);
};

const assertArticlesExist = async (ids: string[]) => {
  const unique = [...new Set(ids)];
  if (unique.length !== ids.length) throw badRequest("articleIds contains duplicates");
  const count = await Article.countDocuments({ _id: { $in: unique } });
  if (count !== unique.length) throw badRequest("One or more articles do not exist");
};

export const createEdition = async (actor: NonNullable<Actor>, input: z.infer<typeof createEditionSchema>) => {
  if (await Edition.exists({ editionDate: input.editionDate })) {
    throw conflict("An edition already exists for this date");
  }
  return Edition.create({ ...input, createdBy: actor.id, status: "draft" });
};

export const updateEdition = async (actor: Actor, id: string, input: z.infer<typeof updateEditionSchema>) => {
  const edition = await loadEditableEdition(actor, id);
  if (input.editionDate && (await Edition.exists({ editionDate: input.editionDate, _id: { $ne: id } }))) {
    throw conflict("An edition already exists for this date");
  }
  if (input.articleIds) await assertArticlesExist(input.articleIds);
  edition.set(input);
  await edition.save();
  return edition;
};

export const deleteEdition = async (actor: Actor, id: string) => {
  const edition = await loadEditableEdition(actor, id);
  if (edition.status === "published") throw conflict("Archive the edition before deleting it");
  await Hotspot.deleteMany({ editionId: edition._id });
  await NewspaperPage.deleteMany({ editionId: edition._id });
  await edition.deleteOne();
  return edition;
};

const SCHEDULE_THRESHOLD_MS = 30_000;

/** Publish now, or schedule when publishAt is in the future (the worker publishes it then). */
export const setEditionStatus = async (
  actor: Actor,
  id: string,
  action: "publish" | "archive",
  body: z.infer<typeof publishEditionSchema> = {},
) => {
  const edition = await loadEditableEdition(actor, id);
  if (action === "publish") {
    if (edition.status === "published") throw conflict("Edition is already published");
    if (!(await NewspaperPage.exists({ editionId: edition._id }))) {
      throw badRequest("Add at least one newspaper page before publishing");
    }
    const now = new Date();
    const publishAt = body.publishAt ?? now;
    if (publishAt.getTime() - now.getTime() > SCHEDULE_THRESHOLD_MS) {
      edition.status = "scheduled";
      edition.scheduledAt = publishAt;
    } else {
      edition.status = "published";
      edition.publishedAt = now;
      edition.scheduledAt = undefined;
    }
  } else {
    if (edition.status === "archived") throw conflict("Edition is already archived");
    edition.status = "archived";
    edition.scheduledAt = undefined;
  }
  await edition.save();
  return edition;
};
