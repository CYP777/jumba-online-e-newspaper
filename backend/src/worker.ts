import { Worker } from "bullmq";
import mongoose from "mongoose";
import { logger } from "./common/logger";
import connectDatabase from "./config/database";
import { createQueue, JOBS, QUEUE_NAME, redisConnection } from "./jobs/queue";
import { publishDueContent } from "./jobs/scheduled-publishing";

/**
 * Background worker process (run separately from the API: `npm run worker`).
 * A repeatable job checks for due scheduled articles and editions every minute, so publication is
 * correct even if a schedule is changed or the worker was down at the scheduled time.
 */
const start = async () => {
  await connectDatabase();

  const queue = createQueue();
  await queue.upsertJobScheduler(
    JOBS.publishScheduled,
    { every: 60_000 },
    { name: JOBS.publishScheduled, opts: { removeOnComplete: 100, removeOnFail: 500 } },
  );

  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      if (job.name === JOBS.publishScheduled) return { published: await publishDueContent() };
      throw new Error(`Unknown job ${job.name}`);
    },
    { connection: redisConnection, concurrency: 1 },
  );

  worker.on("failed", (job, error) => logger.error("job failed", { job: job?.name, error: error.message }));
  worker.on("error", (error) => logger.error("worker error", { error: error.message }));
  logger.info("Worker started", { queue: QUEUE_NAME });

  // Catch up immediately on boot instead of waiting for the first tick.
  await publishDueContent();

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, stopping worker`);
    await worker.close();
    await queue.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
};

start().catch((error) => {
  logger.error("Worker failed to start", { error: error instanceof Error ? error.message : error });
  process.exit(1);
});
