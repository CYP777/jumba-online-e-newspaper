import mongoose from "mongoose";
import { logger } from "../common/logger";
import { env, isProduction } from "./env";

const connectDatabase = async (): Promise<void> => {
  // In production, indexes are built explicitly (npm run db:indexes) instead of on every boot.
  mongoose.set("autoIndex", !isProduction);
  mongoose.set("strictQuery", true);

  mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => logger.info("MongoDB reconnected"));

  await mongoose.connect(env.MONGODB_URI);
  logger.info("MongoDB connected");
};

export default connectDatabase;
