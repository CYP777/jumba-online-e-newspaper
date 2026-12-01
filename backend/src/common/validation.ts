import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { badRequest } from "./errors";

export const objectId = z.string().refine(isValidObjectId, "Invalid id");

/** Validates a route parameter as a MongoDB ObjectId. */
export const idParam = (value: unknown, name = "id"): string => {
  if (typeof value !== "string" || !isValidObjectId(value)) throw badRequest(`Invalid ${name}`);
  return value;
};

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const paginate = (page: number, limit: number, total: number) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

/** Slug: lowercase letters/digits (incl. Thai) separated by single hyphens. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(200)
  .regex(/^[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*$/u, "Invalid slug");

export const slugify = (input: string): string =>
  input
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
