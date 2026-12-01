import { z } from "zod";
import { objectId, paginationQuery } from "../common/validation";
import { EDITION_STATUSES } from "./edition.model";

/** Calendar date "YYYY-MM-DD", stored as midnight UTC. */
export const editionDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
  .transform((v, ctx) => {
    const date = new Date(`${v}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== v) {
      ctx.addIssue({ code: "custom", message: "Invalid date" });
      return z.NEVER;
    }
    return date;
  });

export const createEditionSchema = z.object({
  title: z.string().trim().min(1).max(200),
  editionDate,
  editionNumber: z.number().int().min(1).optional(),
});

export const updateEditionSchema = createEditionSchema.partial().extend({
  // Ordered article positions within the edition.
  articleIds: z.array(objectId).max(200).optional(),
});

export const publishEditionSchema = z
  .object({
    // Optional future publication time → "scheduled".
    publishAt: z.coerce.date().optional(),
  })
  .default({});

export const listEditionsQuery = paginationQuery.extend({
  from: editionDate.optional(),
  to: editionDate.optional(),
  status: z.enum(EDITION_STATUSES).optional(),
  view: z.enum(["public", "manage"]).default("public"),
});
