import mongoose from "mongoose";
import { env } from "../config/env";
import { todayEditionDate } from "../editions/edition.access";
import { Article, Category, Edition, Hotspot, NewspaperPage, Settings, User } from "../models";
import { NEWS } from "./news-data";
import { drawEdition, toPercent } from "./news-edition";

/**
 * Seeds the team's real news stories (from the editorial sheet) as published articles, plus a
 * published sample edition (drawn pages with a hotspot over every story) so the front page has
 * something to show. Idempotent: articles upsert by slug, the sample edition is rebuilt.
 * All slugs start with "news-"; `--remove` deletes them and the sample edition.
 */
const SAMPLE_TITLE = "สรุปข่าวประจำวัน (ฉบับตัวอย่าง)";

const removeSampleEdition = async () => {
  const samples = await Edition.find({ title: SAMPLE_TITLE }).select("_id").lean();
  const ids = samples.map((e) => e._id);
  await Hotspot.deleteMany({ editionId: { $in: ids } });
  await NewspaperPage.deleteMany({ editionId: { $in: ids } });
  await Edition.deleteMany({ _id: { $in: ids } });
  return ids.length;
};

const seedSampleEdition = async (authorId: mongoose.Types.ObjectId) => {
  // Dated the day of the newest story (Thailand time), so it never pretends to be today's paper.
  const newest = NEWS.reduce((a, b) => (new Date(a.publishedAt) > new Date(b.publishedAt) ? a : b));
  const editionDate = todayEditionDate(new Date(newest.publishedAt));

  // One edition per day: never overwrite an edition the editors made for that date.
  const existing = await Edition.findOne({ editionDate }).select("title").lean();
  if (existing && existing.title !== SAMPLE_TITLE) {
    console.log(`An edition already exists for ${editionDate.toISOString().slice(0, 10)}; sample edition skipped`);
    return;
  }
  await removeSampleEdition();

  const articles = await Article.find({ slug: { $in: NEWS.map((n) => n.slug) } })
    .sort({ publishedAt: -1 })
    .populate<{ categoryId: { name: string } }>({ path: "categoryId", select: "name" })
    .lean();
  const siteName = (await Settings.findOne().select("siteName").lean())?.siteName ?? "Jumbaa Online";
  const dateLabel = new Intl.DateTimeFormat("th-TH", { dateStyle: "full", timeZone: "UTC" }).format(editionDate);
  const pages = drawEdition(
    articles.map((a) => ({ id: String(a._id), title: a.title, summary: a.summary ?? "", category: a.categoryId.name })),
    siteName,
    dateLabel,
  );

  const edition = await Edition.create({
    title: SAMPLE_TITLE,
    editionDate,
    status: "published",
    publishedAt: new Date(),
    articleIds: articles.map((a) => a._id),
    createdBy: authorId,
  });
  for (const [i, page] of pages.entries()) {
    const doc = await NewspaperPage.create({
      editionId: edition._id,
      pageNumber: i + 1,
      title: i === 0 ? "หน้าหนึ่ง" : `หน้า ${i + 1}`,
      imageUrl: page.imageUrl,
      imageWidth: page.width,
      imageHeight: page.height,
    });
    await Hotspot.insertMany(
      page.stories.map((s) => ({
        pageId: doc._id,
        editionId: edition._id,
        articleId: s.id,
        ...toPercent(s.box),
        label: articles.find((a) => String(a._id) === s.id)?.title ?? "",
      })),
    );
  }
  console.log(`Published sample edition ${editionDate.toISOString().slice(0, 10)}: ${pages.length} pages, ${articles.length} hotspots`);
};

const run = async () => {
  await mongoose.connect(env.MONGODB_URI);

  if (process.argv.includes("--remove")) {
    const editions = await removeSampleEdition();
    const { deletedCount } = await Article.deleteMany({ slug: /^news-/ });
    console.log(`Removed ${deletedCount} news articles and ${editions} sample edition(s)`);
    return mongoose.disconnect();
  }

  const author = await User.findOne({ role: "SUPER_ADMIN" }).select("_id").lean();
  if (!author) throw new Error("No SUPER_ADMIN user found. Run `npm run seed` first.");

  for (const news of NEWS) {
    const category = await Category.findOne({ slug: news.category }).select("_id").lean();
    if (!category) throw new Error(`Category "${news.category}" not found. Run \`npm run seed\` first.`);
    await Article.updateOne(
      { slug: news.slug },
      {
        $set: {
          title: news.title,
          subtitle: news.subtitle,
          summary: news.summary,
          content: news.content,
          featuredImage: `https://picsum.photos/seed/${news.slug}/1600/900`,
          categoryId: category._id,
          authorId: author._id,
          status: "published",
          publishedAt: new Date(news.publishedAt),
        },
        $setOnInsert: { viewCount: 0 },
      },
      { upsert: true },
    );
  }
  console.log(`Upserted ${NEWS.length} news articles`);

  await seedSampleEdition(author._id);
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
