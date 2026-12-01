import { Queue } from "bullmq";
import { env } from "../config/env";

export const QUEUE_NAME = "newspaper-maintenance";
export const JOBS = { publishScheduled: "publish-scheduled" } as const;

// BullMQ workers require maxRetriesPerRequest: null so blocking commands survive reconnects.
export const redisConnection = { url: env.REDIS_URL, maxRetriesPerRequest: null };

export const createQueue = () => new Queue(QUEUE_NAME, { connection: redisConnection });
