import { Router } from "express";
import { Settings } from "./settings.model";

/** Public, read-only site settings for the reader site. */
export const settingsRouter = Router();

settingsRouter.get("/", async (_req, res) => {
  const s = await Settings.findOne({ key: "site" }).lean();
  res.json({
    success: true,
    data: {
      siteName: s?.siteName ?? "Jumbaa Online",
      tagline: s?.tagline ?? "",
      contactEmail: s?.contactEmail ?? "",
      articlesPerPage: s?.articlesPerPage ?? 12,
    },
  });
});
