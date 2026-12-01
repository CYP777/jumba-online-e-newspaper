import type { Schema } from "mongoose";

/**
 * API-friendly JSON output: `id` instead of `_id`. `hidden` fields are always stripped,
 * even on freshly created documents (where `select: false` does not apply).
 */
export const withJson = <S extends Schema>(schema: S, hidden: string[] = []): S => {
  const transform = (_doc: unknown, ret: Record<string, unknown>) => {
    ret.id = String(ret._id);
    delete ret._id;
    for (const field of hidden) delete ret[field];
    return ret;
  };
  schema.set("toJSON", { virtuals: false, versionKey: false, transform });
  schema.set("toObject", { virtuals: false, versionKey: false, transform });
  return schema;
};

export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
