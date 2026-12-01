import { Article } from "../articles/article.model";
import { DailyStat } from "../analytics/daily-stat.model";
import { Edition } from "../editions/edition.model";

const ARTICLE_CARD = "title slug status publishedAt viewCount categoryId authorId";
const POPULATE = [
  { path: "categoryId", select: "name slug" },
  { path: "authorId", select: "name" },
];

const dayString = (offsetDays: number) => new Date(Date.now() - offsetDays * 86_400_000).toISOString().slice(0, 10);

/** Summary numbers for the CMS dashboard. Readers are anonymous, so audience is measured in views. */
export const getDashboard = async () => {
  const [statusCounts, editionCounts, viewsTotal, viewsToday, views30, recentlyPublished, mostRead, pending] =
    await Promise.all([
      Article.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
      Edition.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
      Article.aggregate<{ n: number }>([{ $group: { _id: null, n: { $sum: "$viewCount" } } }]),
      sumViews(dayString(0), dayString(0)),
      sumViews(dayString(29), dayString(0)),
      Article.find({ status: "published" }).select(ARTICLE_CARD).sort({ publishedAt: -1 }).limit(6).populate(POPULATE),
      Article.find({ status: "published" }).select(ARTICLE_CARD).sort({ viewCount: -1 }).limit(6).populate(POPULATE),
      Article.find({ status: "pending" }).select(`${ARTICLE_CARD} submittedAt`).sort({ submittedAt: 1 }).limit(6).populate(POPULATE),
    ]);

  const byStatus = Object.fromEntries(statusCounts.map((s) => [s._id, s.n]));
  const editionsByStatus = Object.fromEntries(editionCounts.map((s) => [s._id, s.n]));
  return {
    articles: {
      total: statusCounts.reduce((sum, s) => sum + s.n, 0),
      published: byStatus.published ?? 0,
      draft: byStatus.draft ?? 0,
      pending: byStatus.pending ?? 0,
      scheduled: byStatus.scheduled ?? 0,
      archived: byStatus.archived ?? 0,
    },
    editions: {
      total: editionCounts.reduce((sum, s) => sum + s.n, 0),
      published: editionsByStatus.published ?? 0,
      draft: editionsByStatus.draft ?? 0,
    },
    views: { total: viewsTotal[0]?.n ?? 0, today: viewsToday, last30Days: views30 },
    recentlyPublished,
    mostRead,
    pending,
  };
};

const sumViews = async (from: string, to: string) => {
  const [r] = await DailyStat.aggregate<{ n: number }>([
    { $match: { day: { $gte: from, $lte: to } } },
    { $group: { _id: null, n: { $sum: "$views" } } },
  ]);
  return r?.n ?? 0;
};

/** Daily views (all content), top articles and views per category over the last `days` days. */
export const getAnalytics = async (days: number) => {
  const from = dayString(days - 1);
  const to = dayString(0);

  const [daily, topArticleStats] = await Promise.all([
    DailyStat.aggregate<{ _id: string; views: number }>([
      { $match: { day: { $gte: from, $lte: to } } },
      { $group: { _id: "$day", views: { $sum: "$views" } } },
      { $sort: { _id: 1 } },
    ]),
    DailyStat.aggregate<{ _id: string; views: number }>([
      { $match: { day: { $gte: from, $lte: to }, targetType: "article" } },
      { $group: { _id: "$targetId", views: { $sum: "$views" } } },
      { $sort: { views: -1 } },
      { $limit: 200 },
    ]),
  ]);

  const articles = await Article.find({ _id: { $in: topArticleStats.map((s) => s._id) } })
    .select("title slug categoryId")
    .populate({ path: "categoryId", select: "name" });
  const byId = new Map(articles.map((a) => [a.id as string, a]));

  const byCategory = new Map<string, number>();
  for (const s of topArticleStats) {
    const category = (byId.get(s._id)?.categoryId as unknown as { name?: string } | null)?.name ?? "ไม่ระบุ";
    byCategory.set(category, (byCategory.get(category) ?? 0) + s.views);
  }

  // Fill missing days with zero so charts have a continuous axis.
  const counts = new Map(daily.map((d) => [d._id, d.views]));
  const series = Array.from({ length: days }, (_, i) => {
    const day = dayString(days - 1 - i);
    return { day, views: counts.get(day) ?? 0 };
  });

  return {
    range: { from, to, days },
    totalViews: series.reduce((sum, d) => sum + d.views, 0),
    daily: series,
    topArticles: topArticleStats
      .filter((s) => byId.has(s._id))
      .slice(0, 10)
      .map((s) => ({ id: s._id, title: byId.get(s._id)!.title, slug: byId.get(s._id)!.slug, views: s.views })),
    byCategory: [...byCategory.entries()].map(([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views),
  };
};
