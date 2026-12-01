import mongoose from "mongoose";
import { hashPassword } from "../auth/auth.service";
import { env } from "../config/env";
import { Category, Settings, User } from "../models";

const DEFAULT_CATEGORIES = [
  { name: "ข่าวการเมือง", slug: "politics" },
  { name: "เศรษฐกิจ", slug: "economy" },
  { name: "ข่าวต่างประเทศ", slug: "world" },
  { name: "สังคม", slug: "society" },
  { name: "กีฬา", slug: "sports" },
  { name: "บันเทิง", slug: "entertainment" },
  { name: "เทคโนโลยี", slug: "technology" },
];

/** Idempotent: creates the first SUPER_ADMIN, default categories and site settings if missing. */
const run = async () => {
  await mongoose.connect(env.MONGODB_URI);

  if (env.SEED_ADMIN_EMAIL && env.SEED_ADMIN_PASSWORD) {
    const exists = await User.exists({ email: env.SEED_ADMIN_EMAIL.toLowerCase() });
    if (exists) {
      console.log(`Admin ${env.SEED_ADMIN_EMAIL} already exists, skipped`);
    } else {
      await User.create({
        email: env.SEED_ADMIN_EMAIL,
        name: env.SEED_ADMIN_NAME,
        passwordHash: await hashPassword(env.SEED_ADMIN_PASSWORD),
        role: "SUPER_ADMIN",
      });
      console.log(`Created SUPER_ADMIN ${env.SEED_ADMIN_EMAIL}`);
    }
  } else {
    console.log("SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set, admin user skipped");
  }

  for (const [order, category] of DEFAULT_CATEGORIES.entries()) {
    await Category.updateOne({ slug: category.slug }, { $setOnInsert: { ...category, order } }, { upsert: true });
  }
  console.log(`Ensured ${DEFAULT_CATEGORIES.length} default categories`);

  await Settings.updateOne({ key: "site" }, { $setOnInsert: { key: "site" } }, { upsert: true });
  console.log("Ensured site settings");

  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
