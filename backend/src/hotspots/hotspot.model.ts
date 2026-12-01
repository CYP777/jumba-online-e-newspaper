import { type InferSchemaType, Schema, model } from "mongoose";
import { withJson } from "../common/schema";

const percent = { type: Number, required: true, min: 0, max: 100 };

const hotspotSchema = new Schema(
  {
    pageId: { type: Schema.Types.ObjectId, ref: "NewspaperPage", required: true },
    // Denormalised from the page so an edition's hotspots can be loaded/deleted in one query.
    editionId: { type: Schema.Types.ObjectId, ref: "Edition", required: true },
    articleId: { type: Schema.Types.ObjectId, ref: "Article", required: true },
    // Normalised coordinates, percentages (0–100) of the page image.
    x: percent,
    y: percent,
    width: { ...percent, min: 0.5 },
    height: { ...percent, min: 0.5 },
    label: { type: String, default: "", maxlength: 200 },
  },
  { collection: "hotspots", timestamps: true, versionKey: false },
);

// Updates go through doc.save(), so this invariant holds for both create and edit.
hotspotSchema.pre("validate", function () {
  const box = this as unknown as { x: number; y: number; width: number; height: number };
  if (box.x + box.width > 100.0001 || box.y + box.height > 100.0001) {
    this.invalidate("width", "Hotspot must stay within the page (x + width ≤ 100, y + height ≤ 100)");
  }
});

hotspotSchema.index({ pageId: 1 });
hotspotSchema.index({ editionId: 1 });
hotspotSchema.index({ articleId: 1 });

withJson(hotspotSchema);

export type HotspotDoc = InferSchemaType<typeof hotspotSchema>;
export const Hotspot = model("Hotspot", hotspotSchema);
