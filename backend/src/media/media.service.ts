import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { Article } from "../articles/article.model";
import { badRequest, forbidden, HttpError, notFound } from "../common/errors";
import { logger } from "../common/logger";
import type { Role } from "../common/roles";
import { escapeRegex } from "../common/schema";
import { paginate } from "../common/validation";
import { env } from "../config/env";
import { isEditorial } from "../articles/article.access";
import { NewspaperPage } from "../newspaper-pages/page.model";
import { Media } from "./media.model";

/** Formats detected from file content by sharp → stored extension and MIME type. SVG is excluded (scriptable). */
const FORMATS: Record<string, { ext: string; mime: string }> = {
  jpeg: { ext: "jpg", mime: "image/jpeg" },
  png: { ext: "png", mime: "image/png" },
  webp: { ext: "webp", mime: "image/webp" },
  gif: { ext: "gif", mime: "image/gif" },
};

export const uploadDir = path.resolve(env.UPLOAD_DIR);
export const UPLOAD_URL_PREFIX = "/uploads/";

export const saveUpload = async (
  file: { buffer: Buffer; originalname: string; size: number },
  uploadedBy: string,
  alt = "",
) => {
  // Trust the bytes, not the client-supplied name or MIME type.
  const meta = await sharp(file.buffer).metadata().catch(() => null);
  const format = meta?.format ? FORMATS[meta.format] : undefined;
  if (!meta || !format) throw badRequest("Unsupported file type. Allowed: JPEG, PNG, WebP, GIF");
  if ((meta.width ?? 0) * (meta.height ?? 0) > 100_000_000) throw badRequest("Image dimensions are too large");

  const filename = `${randomUUID()}.${format.ext}`;
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, filename), file.buffer, { flag: "wx" });

  try {
    return await Media.create({
      filename,
      originalName: path.basename(file.originalname).slice(0, 255),
      mimeType: format.mime,
      size: file.size,
      width: meta.width,
      height: meta.height,
      url: UPLOAD_URL_PREFIX + filename,
      alt,
      uploadedBy,
    });
  } catch (error) {
    await unlink(path.join(uploadDir, filename)).catch(() => undefined);
    throw error;
  }
};

export const listMedia = async (query: { q?: string; page: number; limit: number }) => {
  const filter = query.q
    ? { $or: [{ originalName: new RegExp(escapeRegex(query.q), "i") }, { alt: new RegExp(escapeRegex(query.q), "i") }] }
    : {};
  const [items, total] = await Promise.all([
    Media.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate({ path: "uploadedBy", select: "name" }),
    Media.countDocuments(filter),
  ]);
  return { items, pagination: paginate(query.page, query.limit, total) };
};

/** Where a media URL is referenced. Media in use cannot be deleted. */
export const findMediaUsage = async (url: string) => {
  const inContent = new RegExp(escapeRegex(url));
  const [articles, pages] = await Promise.all([
    Article.find({ $or: [{ featuredImage: url }, { content: inContent }] }).select("title").limit(20).lean(),
    NewspaperPage.find({ imageUrl: url }).select("editionId pageNumber").limit(20).lean(),
  ]);
  return {
    articles: articles.map((a) => ({ id: String(a._id), title: a.title })),
    pages: pages.map((p) => ({ id: String(p._id), editionId: String(p.editionId), pageNumber: p.pageNumber })),
  };
};

export const deleteMedia = async (actor: { id: string; role: Role }, id: string) => {
  const media = await Media.findById(id);
  if (!media) throw notFound("Media");
  if (!isEditorial(actor) && String(media.uploadedBy) !== actor.id) {
    throw forbidden("You can only delete media you uploaded");
  }
  const usage = await findMediaUsage(media.url);
  if (usage.articles.length || usage.pages.length) {
    throw new HttpError(409, "Media is in use and cannot be deleted", "CONFLICT", usage);
  }
  await media.deleteOne();
  await unlink(path.join(uploadDir, media.filename)).catch((error) =>
    logger.warn("media file already missing", { filename: media.filename, error: String(error) }),
  );
  return media;
};
