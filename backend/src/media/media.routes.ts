import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { audit } from "../audit/audit.service";
import { authorize } from "../auth/auth.middleware";
import { badRequest, HttpError, notFound } from "../common/errors";
import { STAFF_ROLES } from "../common/roles";
import { idParam, paginationQuery } from "../common/validation";
import { env } from "../config/env";
import { Media } from "./media.model";
import { deleteMedia, findMediaUsage, listMedia, saveUpload } from "./media.service";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.UPLOAD_MAX_BYTES, files: 1, fields: 5 },
}).single("file");

const altSchema = z.string().trim().max(300).optional();

export const mediaRouter = Router();
mediaRouter.use(...authorize(...STAFF_ROLES));

mediaRouter.post("/upload", async (req, res) => {
  await new Promise<void>((resolve, reject) =>
    upload(req, res, (error: unknown) => {
      if (error instanceof multer.MulterError) {
        return reject(
          error.code === "LIMIT_FILE_SIZE"
            ? new HttpError(413, `File exceeds ${Math.round(env.UPLOAD_MAX_BYTES / 1024 / 1024)} MB`, "PAYLOAD_TOO_LARGE")
            : badRequest(error.message),
        );
      }
      return error ? reject(error) : resolve();
    }),
  );
  if (!req.file) throw badRequest('No file uploaded (expected multipart field "file")');
  const media = await saveUpload(req.file, req.user!.id, altSchema.parse(req.body?.alt) ?? "");
  await audit(req, "media.upload", "media", media.id, { originalName: media.originalName, size: media.size });
  res.status(201).json({ success: true, data: media });
});

mediaRouter.get("/", async (req, res) => {
  const query = paginationQuery.extend({ q: z.string().trim().max(200).optional() }).parse(req.query);
  const result = await listMedia(query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

mediaRouter.get("/:id/usage", async (req, res) => {
  const media = await Media.findById(idParam(req.params.id));
  if (!media) throw notFound("Media");
  res.json({ success: true, data: await findMediaUsage(media.url) });
});

mediaRouter.patch("/:id", async (req, res) => {
  const id = idParam(req.params.id);
  const { alt } = z.object({ alt: z.string().trim().max(300) }).parse(req.body);
  const media = await Media.findByIdAndUpdate(id, { alt }, { new: true });
  if (!media) throw notFound("Media");
  res.json({ success: true, data: media });
});

mediaRouter.delete("/:id", async (req, res) => {
  const id = idParam(req.params.id);
  const media = await deleteMedia(req.user!, id);
  await audit(req, "media.delete", "media", id, { originalName: media.originalName });
  res.json({ success: true });
});
