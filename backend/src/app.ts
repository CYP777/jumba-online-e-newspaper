import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import { adminRouter } from "./admin/admin.routes";
import { settingsRouter } from "./settings/settings.routes";
import { analyticsRouter } from "./analytics/analytics.routes";
import { articleRouter } from "./articles/article.routes";
import { authRouter } from "./auth/auth.routes";
import { editionRouter } from "./editions/edition.routes";
import { hotspotRouter } from "./hotspots/hotspot.routes";
import { pageRouter } from "./newspaper-pages/page.routes";
import { mediaRouter } from "./media/media.routes";
import { uploadDir } from "./media/media.service";
import { notificationRouter } from "./notifications/notification.routes";
import { categoryRouter } from "./categories/category.routes";
import { apiLimiter, authLimiter } from "./common/rate-limit";
import { errorHandler, notFoundHandler, requestLogger } from "./common/middleware";
import { env } from "./config/env";

const app = express();

app.disable("x-powered-by");
if (env.TRUST_PROXY) app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / non-browser requests (no Origin header) and whitelisted origins only.
      if (!origin || env.CORS_ORIGINS.includes(origin)) return callback(null, true);
      callback(null, false);
    },
    credentials: true,
  }),
);
app.use(requestLogger);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Uploaded images. In production Nginx serves this path directly from the same volume.
app.use(
  "/uploads",
  express.static(uploadDir, {
    immutable: true,
    maxAge: "365d",
    index: false,
    fallthrough: false,
    setHeaders: (res) => res.setHeader("Cross-Origin-Resource-Policy", "cross-origin"),
  }),
);

app.get("/api/health", (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    success: dbUp,
    message: "Jumba Online API",
    database: dbUp ? "up" : "down",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter, authRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/articles", articleRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/media", mediaRouter);
app.use("/api/editions", editionRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/admin", adminRouter);
app.use("/api", pageRouter);
app.use("/api", hotspotRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
