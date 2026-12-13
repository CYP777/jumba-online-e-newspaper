/**
 * Draws a sample edition's pages as SVG newspaper pages from article text, and returns each
 * story's box so the seed can place a hotspot exactly over it (percent of the page).
 * Pages are embedded as data: URLs (allowed by the site's CSP), so no upload or file is needed.
 */

export type StoryInput = { id: string; title: string; summary: string; category: string };
export type Box = { x: number; y: number; width: number; height: number };
export type DrawnPage = { imageUrl: string; width: number; height: number; stories: { id: string; box: Box }[] };

const W = 1200;
const H = 1680;
const M = 50; // page margin
const GAP = 24;
const SERIF = "'Noto Serif Thai', 'Sarabun', Tahoma, serif";
const SANS = "'Sarabun', 'Noto Sans Thai', Tahoma, sans-serif";

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Thai vowels and tone marks above/below a consonant take no width of their own.
const COMBINING = /[ัิ-ฺ็-๎]/g;
const visualLength = (s: string) => s.replace(COMBINING, "").length;

const thaiWords = new Intl.Segmenter("th", { granularity: "word" });

/** Wraps text to lines of at most `maxChars` visual characters, ending with "…" past `maxLines`. */
const wrap = (text: string, maxChars: number, maxLines: number): string[] => {
  const lines: string[] = [];
  let line = "";
  for (const { segment } of thaiWords.segment(text.replace(/\s+/g, " ").trim())) {
    if (visualLength(line + segment) > maxChars && line.trim()) {
      lines.push(line.trim());
      line = segment.trimStart();
    } else {
      line += segment;
    }
  }
  if (line.trim()) lines.push(line.trim());
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[\s,]+$/, "")}…`;
  return kept;
};

const textLines = (lines: string[], x: number, y: number, size: number, lineHeight: number, attrs: string) =>
  lines
    .map((l, i) => `<text x="${x}" y="${y + i * lineHeight}" font-size="${size}" ${attrs}>${escape(l)}</text>`)
    .join("");

/** One story: category, headline, a picture placeholder and as much summary as fits. */
const drawStory = (s: StoryInput, box: Box, lead: boolean) => {
  const pad = 4;
  const x = box.x + pad;
  const inner = box.width - pad * 2;
  const headSize = lead ? 46 : 30;
  const bodySize = lead ? 24 : 20;
  // Average Thai glyph advance in Sarabun/Tahoma, with headroom so lines never cross the column.
  const charsPer = (size: number) => Math.floor(inner / (size * 0.6));

  let y = box.y + 22;
  let svg = `<text x="${x}" y="${y}" font-size="17" font-family="${SANS}" font-weight="700" fill="#b4232a" letter-spacing="1">${escape(s.category.toUpperCase())}</text>`;
  y += 14 + headSize;
  const head = wrap(s.title, charsPer(headSize), lead ? 2 : 3);
  svg += textLines(head, x, y, headSize, headSize * 1.25, `font-family="${SERIF}" font-weight="700" fill="#111"`);
  y += (head.length - 1) * headSize * 1.25 + 22;

  const pictureH = lead ? 300 : 150;
  svg += `<rect x="${x}" y="${y}" width="${inner}" height="${pictureH}" fill="#d9d4c7"/>`;
  svg += `<path d="M${x} ${y + pictureH} l${inner * 0.3} ${-pictureH * 0.45} l${inner * 0.2} ${pictureH * 0.25} l${inner * 0.25} ${-pictureH * 0.35} l${inner * 0.25} ${pictureH * 0.55} z" fill="#c6bfae"/>`;
  y += pictureH + 18 + bodySize;

  const lineH = bodySize * 1.5;
  const fits = Math.max(1, Math.floor((box.y + box.height - y) / lineH) + 1);
  svg += textLines(wrap(s.summary, charsPer(bodySize), fits), x, y, bodySize, lineH, `font-family="${SANS}" fill="#333"`);
  return svg;
};

const masthead = (siteName: string, dateLabel: string) =>
  `<text x="${W / 2}" y="${M + 92}" text-anchor="middle" font-size="96" font-family="${SERIF}" font-weight="700" fill="#111">${escape(siteName)}</text>` +
  `<line x1="${M}" y1="${M + 122}" x2="${W - M}" y2="${M + 122}" stroke="#111" stroke-width="3"/>` +
  `<text x="${M}" y="${M + 150}" font-size="20" font-family="${SANS}" fill="#333">${escape(dateLabel)}</text>` +
  `<text x="${W - M}" y="${M + 150}" text-anchor="end" font-size="20" font-family="${SANS}" fill="#333">ฉบับตัวอย่าง</text>` +
  `<line x1="${M}" y1="${M + 164}" x2="${W - M}" y2="${M + 164}" stroke="#111" stroke-width="1"/>`;

const runningHead = (siteName: string, dateLabel: string, pageNumber: number) =>
  `<text x="${M}" y="${M + 30}" font-size="30" font-family="${SERIF}" font-weight="700" fill="#111">${escape(siteName)}</text>` +
  `<text x="${W - M}" y="${M + 30}" text-anchor="end" font-size="20" font-family="${SANS}" fill="#333">${escape(dateLabel)} · หน้า ${pageNumber}</text>` +
  `<line x1="${M}" y1="${M + 48}" x2="${W - M}" y2="${M + 48}" stroke="#111" stroke-width="2"/>`;

/** Two-column grid of `rows` rows filling the page from `top` down. */
const grid = (top: number, rows: number): Box[] => {
  const colW = (W - M * 2 - GAP) / 2;
  const rowH = (H - M - top - GAP * (rows - 1)) / rows;
  return Array.from({ length: rows * 2 }, (_, i) => ({
    x: M + (i % 2) * (colW + GAP),
    y: top + Math.floor(i / 2) * (rowH + GAP),
    width: colW,
    height: rowH,
  }));
};

/** Front page: masthead, a lead story and a 2×2 grid. Later pages: 2×3 grids. */
export const drawEdition = (stories: StoryInput[], siteName: string, dateLabel: string): DrawnPage[] => {
  const pages: DrawnPage[] = [];
  let rest = stories;
  while (rest.length) {
    const front = pages.length === 0;
    const top = front ? M + 190 : M + 74;
    const boxes = front
      ? [{ x: M, y: top, width: W - M * 2, height: 540 }, ...grid(top + 540 + GAP, 2)]
      : grid(top, 3);
    const placed = rest.slice(0, boxes.length).map((s, i) => ({ s, box: boxes[i] }));
    rest = rest.slice(placed.length);

    const body = placed
      .map(({ s, box }, i) => {
        // Hairline rule under the lead and between columns, like a printed page.
        const rule =
          front && i === 0
            ? `<line x1="${M}" y1="${box.y + box.height + GAP / 2}" x2="${W - M}" y2="${box.y + box.height + GAP / 2}" stroke="#999"/>`
            : box.x > M
              ? `<line x1="${box.x - GAP / 2}" y1="${box.y}" x2="${box.x - GAP / 2}" y2="${box.y + box.height}" stroke="#bbb"/>`
              : "";
        return rule + drawStory(s, box, front && i === 0);
      })
      .join("");
    const head = front ? masthead(siteName, dateLabel) : runningHead(siteName, dateLabel, pages.length + 1);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#f7f4ec"/>${head}${body}</svg>`;

    pages.push({
      imageUrl: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
      width: W,
      height: H,
      stories: placed.map(({ s, box }) => ({ id: s.id, box })),
    });
  }
  return pages;
};

/** A box in pixels as hotspot percentages of the page (2 decimals, kept inside the page). */
export const toPercent = (box: Box): Box => {
  const pct = (v: number, of: number) => Math.round((v / of) * 10_000) / 100;
  const x = pct(box.x, W);
  const y = pct(box.y, H);
  return { x, y, width: Math.min(pct(box.width, W), 100 - x), height: Math.min(pct(box.height, H), 100 - y) };
};
