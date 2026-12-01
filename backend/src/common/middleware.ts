import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { isProduction } from "../config/env";
import { forbidden, HttpError } from "./errors";
import { logger } from "./logger";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF guard: browsers must send state-changing requests from this exact origin. Both apps call
 * the API same-origin (Nginx in production, the Vite proxy in development), so no cross-origin
 * caller is legitimate. Exact origin, not just same site: the public site shares the parent
 * domain with the admin CMS and must not be able to act with staff cookies.
 * Non-browser clients send neither header and are unaffected.
 */
export const sameOriginOnly: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.get("origin");
  const fetchSite = req.get("sec-fetch-site");
  const crossOrigin = origin
    ? origin !== `${req.protocol}://${req.get("host")}`
    : fetchSite !== undefined && fetchSite !== "same-origin" && fetchSite !== "none";
  if (crossOrigin) throw forbidden("Cross-origin request rejected");
  next();
};

export const requestLogger: RequestHandler = (req, res, next) => {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    logger.info("request", {
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      ms: Number(process.hrtime.bigint() - start) / 1e6,
      ip: req.ip,
      userId: req.user?.id,
    });
  });
  next();
};

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: `Route ${req.method} ${req.path} not found` },
  });
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500;
  let code = "INTERNAL_ERROR";
  let message = "Internal server error";
  let details: unknown;

  if (err instanceof HttpError) {
    ({ status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 400;
    code = "VALIDATION_ERROR";
    message = "Invalid request data";
    details = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    code = "BAD_REQUEST";
    message = `Invalid value for ${err.path}`;
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    code = "VALIDATION_ERROR";
    message = "Invalid request data";
    details = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
  } else if (typeof err === "object" && err && (err as { code?: number }).code === 11000) {
    status = 409;
    code = "CONFLICT";
    const keys = Object.keys((err as { keyValue?: object }).keyValue ?? {});
    message = `Duplicate value for ${keys.join(", ") || "unique field"}`;
  } else if (err?.type === "entity.parse.failed") {
    status = 400;
    code = "BAD_REQUEST";
    message = "Malformed JSON body";
  } else if (err?.type === "entity.too.large") {
    status = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "Request body too large";
  } else if (typeof err?.status === "number" && err.status >= 400 && err.status < 500) {
    // http-errors raised by Express internals (e.g. static file not found).
    status = err.status;
    code = status === 404 ? "NOT_FOUND" : "BAD_REQUEST";
    message = status === 404 ? "Not found" : err.expose && err.message ? err.message : "Request failed";
  }

  if (status >= 500) {
    logger.error("unhandled error", {
      path: req.originalUrl,
      error: err instanceof Error ? { message: err.message, stack: err.stack } : err,
    });
  }

  res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      ...(!isProduction && status >= 500 && err instanceof Error ? { stack: err.stack } : {}),
    },
  });
};
