import mongoose from "mongoose";
import { env } from "../config/env";
import * as models from "../models";

/** Builds/updates MongoDB indexes for every model. Run on deploy (autoIndex is off in production). */
const run = async () => {
  await mongoose.connect(env.MONGODB_URI);
  for (const [name, model] of Object.entries(models)) {
    const dropped = await model.syncIndexes();
    console.log(`${name}: indexes synced${dropped.length ? `, dropped ${dropped.join(", ")}` : ""}`);
  }
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
