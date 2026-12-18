/**
 * Generates the link-preview (Open Graph) card for every post, TIL and link,
 * plus a default card for the other pages. Runs before `next build` (the
 * npm "prebuild" script) and writes JPEGs to public/og/, which is git-ignored.
 *
 *   public/og/posts/<slug>.jpg   public/og/til/<slug>.jpg
 *   public/og/links/<slug>.jpg   public/og/default.jpg
 *
 * Look: the site's off-white paper with grain, set in a typewriter face with
 * slightly uneven ink, and a red accent like the red half of a typewriter ribbon.
 * Satori lays the card out as SVG, the paper and ink filters are added to that
 * SVG, resvg rasterises it, and sharp encodes a small JPEG (noise makes PNGs huge).
 *
 * Drawing a card takes ~0.5s, so finished cards are cached in .next/cache/og-images
 * (Next leaves that folder alone, and Netlify keeps it between deploys) under a
 * fingerprint of the card's text plus this script and the font. Each build only
 * draws cards that are new or changed; changing the design redraws them all.
 *
 * Run on its own with `npm run og`.
 */
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { createRequire } from "module";
import satori from "satori";
import { renderAsync } from "@resvg/resvg-js";
import sharp from "sharp";
import { format, parseISO } from "date-fns";
import { getAllPosts, getAllTils } from "../lib/postsApi";
import { getAllLinks, type LinkEntry } from "../lib/linksApi";
import { OG_IMAGE_WIDTH as W, OG_IMAGE_HEIGHT as H } from "../lib/constants";

const OUT = path.join(process.cwd(), "public", "og");
const CACHE = path.join(process.cwd(), ".next", "cache", "og-images");

const require = createRequire(import.meta.url);
const fontFile = (file: string) =>
  fs.readFileSync(require.resolve(`@fontsource/courier-prime/files/${file}`));
const FAMILY = "Courier Prime";
const fonts = [400, 700].flatMap((weight) =>
  ["latin", "latin-ext"].map((subset) => ({
    name: FAMILY,
    weight: weight as 400 | 700,
    style: "normal" as const,
    data: fontFile(`courier-prime-${subset}-${weight}-normal.woff`),
  }))
);

const INK = "#1c1917"; // stone-900
const FADED = "#57534e"; // stone-600
const RED = "#b42318";
const PAPER = "#fafaf9"; // stone-50, the site background

// ---------- layout ----------

type Node = { type: string; props: { style: Record<string, unknown>; children: (Node | string)[] } };
const h = (style: Record<string, unknown>, ...children: (Node | string | null | false)[]): Node => ({
  type: "div",
  props: {
    style: { display: "flex", ...style },
    children: children.filter((c): c is Node | string => c !== null && c !== false && c !== ""),
  },
});

type Card = {
  /** Small red label at the top: POST, TIL, "via example.com". */
  label: string;
  title: string;
  /** Optional line under the title (a link's commentary). */
  sub?: string;
  /** Bottom right: the date, or "shared link". */
  meta: string;
};

const PAD_X = 80;
const TEXT_W = W - PAD_X * 2;
const CHAR_W = 0.6; // Courier Prime advance width, in ems

/** Lines `text` wraps to at `size`px, wrapping on spaces like the browser would. */
function lineCount(text: string, size: number): number {
  const perLine = Math.floor(TEXT_W / (size * CHAR_W));
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/)) {
    const len = word.length;
    if (used === 0) used = len;
    else if (used + 1 + len <= perLine) used += 1 + len;
    else {
      lines += 1;
      used = len;
    }
    while (used > perLine) {
      lines += 1;
      used -= perLine;
    }
  }
  return lines;
}

/** Largest title size that fits; long titles get smaller type and, at worst, an ellipsis. */
function fitTitle(title: string, hasSub: boolean): { text: string; size: number } {
  const maxLines = hasSub ? 2 : 3;
  for (const size of [96, 80, 64, 56]) {
    if (lineCount(title, size) <= (size === 96 ? 2 : maxLines)) return { text: title, size };
  }
  const size = 48;
  const words = title.split(" ");
  let text = title;
  while (lineCount(text, size) > maxLines + 1 && words.length > 1) {
    words.pop();
    text = words.join(" ").replace(/[\s,.;:–—-]+$/, "") + "…";
  }
  return { text, size };
}

function cardLayout({ label, title, sub, meta }: Card): Node {
  const fit = fitTitle(title, Boolean(sub));
  return h(
    {
      width: W,
      height: H,
      boxSizing: "border-box",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: `72px ${PAD_X}px`,
      fontFamily: FAMILY,
    },
    h({ fontSize: 28, color: RED, textTransform: "uppercase", letterSpacing: 4 }, label),
    h(
      { flexDirection: "column" },
      h({ fontSize: fit.size, fontWeight: 700, lineHeight: 1.12, color: INK }, fit.text),
      sub ? h({ fontSize: 30, color: FADED, marginTop: 24, lineHeight: 1.4 }, sub) : null
    ),
    h(
      {
        justifyContent: "space-between",
        alignItems: "center",
        borderTop: `3px solid ${INK}`,
        paddingTop: 26,
      },
      h(
        { fontSize: 32, fontWeight: 700, color: INK },
        { type: "span", props: { style: {}, children: ["aamir jawaid"] } },
        { type: "span", props: { style: { color: RED }, children: ["."] } }
      ),
      h({ fontSize: 28, color: FADED }, meta)
    )
  );
}

// ---------- paper + ink ----------

// Off-white sheet with a contrast-boosted grain so it survives downscaling and JPEG.
// The grain is mostly white with dark specks: multiply only darkens, so a mid-grey
// grain would turn the whole sheet grey and read as beige next to white pages.
// Identical on every card, so it's drawn once and each card's ink is laid on top.
const PAPER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${PAPER}"/>
<filter id="grain" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="7" stitchTiles="stitch"/>
  <feColorMatrix type="saturate" values="0"/>
  <feComponentTransfer>
    <feFuncR type="linear" slope="2.2" intercept="0.05"/>
    <feFuncG type="linear" slope="2.2" intercept="0.05"/>
    <feFuncB type="linear" slope="2.2" intercept="0.05"/>
  </feComponentTransfer>
</filter>
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.5" style="mix-blend-mode:multiply"/>
</svg>`;

const RESVG_OPTIONS = { fitTo: { mode: "width" as const, value: W } };
let paperPng: Promise<Buffer> | null = null;
const paper = () => (paperPng ??= renderAsync(PAPER_SVG, RESVG_OPTIONS).then((img) => img.asPng()));

// Typewriter ink: wobble the glyph edges, vary the density so some strikes are
// lighter, and punch tiny gaps where the ribbon didn't catch.
const INK_FILTER = `
<filter id="ink" x="-2%" y="-2%" width="104%" height="104%">
  <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4" result="edge"/>
  <feDisplacementMap in="SourceGraphic" in2="edge" scale="2.5" xChannelSelector="R" yChannelSelector="G" result="rough"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.035 0.06" numOctaves="2" seed="9" result="strike"/>
  <feColorMatrix in="strike" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.4 0 0 0 0.35" result="density"/>
  <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="21" result="speck"/>
  <feColorMatrix in="speck" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -9 0 0 0 7.4" result="gaps"/>
  <feComposite in="density" in2="gaps" operator="in" result="mask"/>
  <feComposite in="rough" in2="mask" operator="in"/>
</filter>`;

/** Draws a card and returns it as a JPEG. */
async function render(card: Card): Promise<Buffer> {
  let svg = await satori(cardLayout(card) as any, { width: W, height: H, fonts });
  // Everything satori drew goes through the ink filter, on a transparent layer.
  const open = svg.indexOf(">") + 1;
  svg =
    svg.slice(0, open) +
    INK_FILTER +
    `<g filter="url(#ink)">` +
    svg.slice(open).replace(/<\/svg>\s*$/, "</g></svg>");
  // renderAsync runs on libuv's thread pool, so several cards draw in parallel.
  const ink = (await renderAsync(svg, RESVG_OPTIONS)).asPng();
  return sharp(await paper())
    .composite([{ input: ink }])
    .jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
}

// Anything that changes how cards look: this script, the font, the canvas size.
const DESIGN = crypto
  .createHash("sha1")
  .update(fs.readFileSync(path.join(process.cwd(), "scripts", "generate-og-images.ts")))
  .update(require("@fontsource/courier-prime/package.json").version)
  .update(`${W}x${H}`)
  .digest("hex");

const cacheKey = (card: Card) =>
  crypto.createHash("sha1").update(DESIGN).update(JSON.stringify(card)).digest("hex");

/** Writes the card to public/og/<file>, reusing the cached copy when nothing changed. */
async function write(card: Card, file: string, used: Set<string>): Promise<boolean> {
  const key = cacheKey(card);
  used.add(`${key}.jpg`);
  const cached = path.join(CACHE, `${key}.jpg`);
  const out = path.join(OUT, file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (fs.existsSync(cached)) {
    fs.copyFileSync(cached, out);
    return false;
  }
  const jpg = await render(card);
  fs.writeFileSync(out, jpg);
  fs.writeFileSync(cached, jpg);
  return true;
}

// ---------- content ----------

// The font has no emoji; drop them (and the joiners/variation selectors they use).
// (Built with RegExp() because the tsconfig targets ES5, which rejects the `u` flag in a literal.)
const EMOJI = new RegExp("[\\p{Extended_Pictographic}\\u{1F1E6}-\\u{1F1FF}\\u200d\\ufe0f]", "gu");
const clean = (s: string) =>
  s
    .replace(EMOJI, "")
    .replace(/\s+/g, " ")
    .trim();

const dateLabel = (iso: string) => {
  try {
    return format(parseISO(iso), "MMM d, yyyy");
  } catch {
    return "";
  }
};

const linkHost = (link: LinkEntry) => new URL(link.url).hostname.replace(/^www\./, "");

function linkLabel(link: LinkEntry): string {
  if (link.kind === "x" && link.post) return `via @${link.post.handle}`;
  if (link.kind === "youtube") return "via youtube";
  return `via ${linkHost(link)}`;
}

/**
 * The link's title without a trailing site name ("Delivery and Dopamine |
 * michaelheap.com" arrives as "Delivery and Dopamine  michaelheap.com"), since
 * the label above it already names the site.
 */
function linkTitle(link: LinkEntry): string {
  const title = clean(link.displayTitle);
  const host = linkHost(link).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const trimmed = title.replace(new RegExp(`[\\s|·–—-]+${host}$`, "i"), "").trim();
  return trimmed || title;
}

/** First sentence of the commentary, as plain text, kept short. */
function linkSub(link: LinkEntry): string | undefined {
  const plain = clean(link.comment.replace(/<[^>]+>/g, " "));
  if (!plain) return undefined;
  const first = plain.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? plain;
  return first.length > 110 ? `${first.slice(0, 108).replace(/\s+\S*$/, "")}…` : first;
}

async function main() {
  const started = Date.now();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(CACHE, { recursive: true });

  const [posts, tils, links] = await Promise.all([getAllPosts(), getAllTils(), getAllLinks()]);
  const jobs: [Card, string][] = [
    [{ label: "Blog", title: "Life, tech and other things", meta: "aamirj.com" }, "default.jpg"],
    ...posts.map((p): [Card, string] => [
      { label: "Post", title: clean(p.title), meta: dateLabel(p.date) },
      `posts/${p.slug}.jpg`,
    ]),
    ...tils.map((t): [Card, string] => [
      { label: "TIL", title: clean(t.title), meta: dateLabel(t.date) },
      `til/${t.slug}.jpg`,
    ]),
    ...links.map((l): [Card, string] => [
      { label: linkLabel(l), title: linkTitle(l), sub: linkSub(l), meta: "shared link" },
      `links/${l.slug}.jpg`,
    ]),
  ];

  // One batch per core: each render holds a few full-size bitmaps in memory.
  const batch = Math.max(2, os.cpus().length);
  const used = new Set<string>();
  let drawn = 0;
  for (let i = 0; i < jobs.length; i += batch) {
    const results = await Promise.all(jobs.slice(i, i + batch).map(([card, file]) => write(card, file, used)));
    drawn += results.filter(Boolean).length;
  }

  // Forget cards for deleted posts, old titles and old designs, so the cache stays small.
  for (const f of fs.readdirSync(CACHE)) {
    if (!used.has(f)) fs.rmSync(path.join(CACHE, f));
  }

  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`[og] ${jobs.length} preview images (${drawn} drawn, ${jobs.length - drawn} cached) in ${secs}s`);
}

main().catch((err) => {
  console.error("[og] failed to generate preview images");
  console.error(err);
  process.exit(1);
});
