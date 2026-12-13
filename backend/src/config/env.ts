import "dotenv/config";
import { z } from "zod";

const duration = z
  .string()
  .regex(/^\d+[smhd]$/, "must look like 15m, 7d, 3600s");

const emptyAsUnset = (value: unknown) => (value === "" ? undefined : value);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGODB_URI: z.string().min(1),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),

  JWT_ACCESS_SECRET: z.string().min(32, "must be at least 32 characters"),
  JWT_REFRESH_SECRET: z.string().min(32, "must be at least 32 characters"),
  JWT_ACCESS_TTL: duration.default("15m"),
  JWT_REFRESH_TTL: duration.default("7d"),

  UPLOAD_DIR: z.string().default("uploads"),
  UPLOAD_MAX_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),

  // Set when running behind Nginx so req.ip and secure cookies work.
  TRUST_PROXY: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),

  // Compose passes these as "" once cleared after seeding: treat empty as not set.
  SEED_ADMIN_EMAIL: z.preprocess(emptyAsUnset, z.string().email().optional()),
  SEED_ADMIN_PASSWORD: z.preprocess(emptyAsUnset, z.string().min(10).optional()), // same policy as staff passwords
  SEED_ADMIN_NAME: z.string().default("Super Admin"),
});

const parsed = schema
  .refine((e) => e.JWT_ACCESS_SECRET !== e.JWT_REFRESH_SECRET, {
    path: ["JWT_REFRESH_SECRET"],
    message: "must differ from JWT_ACCESS_SECRET",
  })
  .safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:");
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";

/** Converts "15m" / "7d" style durations to milliseconds. */
export const durationToMs = (value: string): number => {
  const amount = Number(value.slice(0, -1));
  const unit = value.slice(-1);
  const factor = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit];
  if (!factor) throw new Error(`Invalid duration: ${value}`);
  return amount * factor;
};
