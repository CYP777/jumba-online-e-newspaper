import mongoose from "mongoose";
import { env } from "../config/env";
import { Article, Category, User } from "../models";
import { NEWS } from "./news-data";

/**
 * Seeds the team's real news stories (from the editorial sheet) as published articles.
 * Idempotent (upserts by slug). All slugs start with "news-"; `--remove` deletes them.
 */
const run = async () => {
  await mongoose.connect(env.MONGODB_URI);

  if (process.argv.includes("--remove")) {
    const { deletedCount } = await Article.deleteMany({ slug: /^news-/ });
    console.log(`Removed ${deletedCount} news articles`);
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
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
