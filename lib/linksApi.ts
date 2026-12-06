import fs from "fs";
import path from "path";
import grayMatter from "gray-matter";
import slugify from "slugify";
import { fromHtml } from "hast-util-from-html";
import { toString } from "hast-util-to-string";
import markdownToHtml from "./markdownToHtml";
import { contentDate } from "./contentDate";

/**
 * Links: things shared from the Blog vault's `Links/` folder (pushed to
 * content/links/ by Enveloppe). A link note is deliberately minimal so it can
 * come straight from the iOS share sheet:
 *
 *   ---
 *   date: 2026-12-02        # optional: otherwise the date it was first published
 *   url: https://...        # optional: otherwise the first URL in the body
 *   title: ...              # optional: otherwise the note name, or fetched from the page
 *   ---
 *   Optional commentary in markdown.
 *
 * Previews (YouTube title, the text of an X post, an article's og: tags) are
 * fetched at build time; if a fetch fails the link still renders as a plain card.
 */

export type LinkKind = "youtube" | "x" | "article";

export type LinkEntry = {
  slug: string;
  date: string;
  url: string;
  kind: LinkKind;
  title: string;
  /** Your own title (the `title` property or a renamed note), when it differs from the page's. */
  heading: string;
  /** Channel, X handle, or site name. */
  source: string;
  description: string;
  /** YouTube video id, when kind is "youtube". */
  videoId: string | null;
  /** HTML of the commentary. */
  comment: string;
  /** Richer details for an X post, when X returned them. */
  post: XPost | null;
  /** What lists show: your title, the page's, or the start of an X post. */
  displayTitle: string;
  /** Where lists send readers: the details page when there's commentary, else the link itself. */
  href: string;
};

export type XPost = {
  name: string;
  handle: string;
  avatar: string;
  /** ISO date the post was made. */
  postedAt: string;
  text: string;
  /** X only shares the start of long posts. */
  truncated: boolean;
  /** Photos, or thumbnails for videos and GIFs (up to 4). */
  media: { url: string; width: number; height: number; video: boolean }[];
};

/** A link note's slug (its details page is /links/<slug>), from its file name. */
export const linkAnchor = (name: string) => slugify(name, { lower: true, strict: true });

const DIR = path.join(process.cwd(), "content", "links");
const URL_RE = /https?:\/\/[^\s<>)\]]+/;
const FETCH_TIMEOUT_MS = 6000;

function youtubeId(u: URL): string | null {
  const host = u.hostname.replace(/^(www\.|m\.)/, "");
  if (host === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") return u.searchParams.get("v");
    const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/);
    if (m) return m[1];
  }
  return null;
}

const isXPost = (u: URL) =>
  /^(www\.|mobile\.)?(x|twitter)\.com$/.test(u.hostname) && /\/status\/\d+/.test(u.pathname);

async function fetchText(url: string, accept = "text/html"): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; blog-link-preview)", Accept: accept },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      redirect: "follow",
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchJson(url: string): Promise<any | null> {
  const text = await fetchText(url, "application/json");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

type Preview = { title: string; source: string; description: string; post?: XPost };

async function previewYoutube(url: string): Promise<Preview | null> {
  const data = await fetchJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
  if (!data?.title) return null;
  return { title: data.title, source: data.author_name ?? "YouTube", description: "" };
}

/** The token X's embed widget sends with each request, derived from the post id. */
const syndicationToken = (id: string) =>
  ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");

const unescapeHtml = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/** Rich post data from X's public embed endpoint (what its embed widget uses). */
async function fetchXPost(id: string): Promise<XPost | null> {
  const d = await fetchJson(
    `https://cdn.syndication.twimg.com/tweet-result?id=${id}&token=${syndicationToken(id)}`
  );
  if (!d?.user || typeof d.text !== "string") return null;
  // Indices count code points; the visible text excludes trailing media links.
  const [start, end] = Array.isArray(d.display_text_range) ? d.display_text_range : [0, undefined];
  let text = Array.from(d.text as string).slice(start, end).join("");
  for (const u of d.entities?.urls ?? []) {
    if (u.url && u.display_url) text = text.split(u.url).join(u.display_url);
  }
  const truncated = Boolean(d.note_tweet);
  text = unescapeHtml(text).trim() + (truncated ? "…" : "");
  const media = (d.mediaDetails ?? []).slice(0, 4).map((m: any) => ({
    url: String(m.media_url_https),
    width: m.original_info?.width ?? 16,
    height: m.original_info?.height ?? 9,
    video: m.type !== "photo",
  }));
  return {
    name: String(d.user.name ?? d.user.screen_name),
    handle: String(d.user.screen_name),
    avatar: String(d.user.profile_image_url_https ?? "").replace("_normal.", "_bigger."),
    postedAt: String(d.created_at ?? ""),
    text,
    truncated,
    media,
  };
}

async function previewX(url: string): Promise<Preview | null> {
  const id = new URL(url).pathname.match(/\/status\/(\d+)/)?.[1];
  const post = id ? await fetchXPost(id) : null;
  if (post) {
    return { title: "", source: `${post.name} (@${post.handle})`, description: post.text, post };
  }

  // Fall back to the oEmbed endpoint: text and author only.
  const data = await fetchJson(
    `https://publish.x.com/oembed?omit_script=1&dnt=true&url=${encodeURIComponent(url)}`
  );
  if (!data?.html) return null;
  // The embed is <blockquote><p>post text</p>&mdash; name (@handle) <a>date</a></blockquote>.
  const tree = fromHtml(String(data.html).replace(/<br\s*\/?>/gi, "\n"), { fragment: true });
  const p = (tree.children as any[])
    .flatMap((n) => (n.type === "element" ? n.children : []))
    .find((n: any) => n.type === "element" && n.tagName === "p");
  const text = p ? toString(p).replace(/\s*pic\.(x|twitter)\.com\/\S+/g, "").trim() : "";
  const handle = String(data.author_url ?? "").split("/").pop();
  return {
    title: "",
    source: handle ? `${data.author_name} (@${handle})` : data.author_name ?? "X",
    description: text,
  };
}

function decodeEntities(s: string): string {
  return toString(fromHtml(s, { fragment: true }));
}

function metaContent(html: string, key: string): string {
  // Match <meta property|name="key" content="..."> in either attribute order.
  const k = key.replace(/[.:]/g, "\\$&");
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`,
    "i"
  );
  const m = html.match(re);
  return m ? decodeEntities(m[1] ?? m[2] ?? "").trim() : "";
}

async function previewArticle(url: string): Promise<Preview | null> {
  const html = await fetchText(url);
  if (!html) return null;
  const head = html.slice(0, 200_000);
  const titleTag = head.match(/<title[^>]*>([^<]*)<\/title>/i);
  return {
    title: metaContent(head, "og:title") || metaContent(head, "twitter:title") || (titleTag ? decodeEntities(titleTag[1]).trim() : ""),
    source: metaContent(head, "og:site_name"),
    description: metaContent(head, "og:description") || metaContent(head, "description"),
  };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Remove the shared URL from the commentary. The share sheet may save it bare,
 * in <angle brackets>, or as a Markdown link whose text spans several lines
 * ("[dax (@thdxr)\n979 likes · 79 replies](https://x.com/...)").
 */
function stripUrl(body: string, url: string): string {
  const u = escapeRe(url);
  return body
    .replace(new RegExp(`\\[[^\\]]*\\]\\(\\s*<?${u}>?\\s*\\)`, "g"), "")
    .split("\n")
    .filter((line) => line.trim().replace(/^<|>$/g, "") !== url)
    .join("\n");
}

/** Drop tracking parameters (X's ?s=12&t=..., YouTube's si=, utm_*). */
function cleanUrl(u: URL): string {
  const clean = new URL(u.href);
  const host = clean.hostname.replace(/^(www\.|m\.|mobile\.)/, "");
  if (host === "x.com" || host === "twitter.com") {
    clean.search = "";
  } else if (host === "youtube.com" || host === "youtu.be") {
    for (const key of Array.from(clean.searchParams.keys())) {
      if (key !== "v" && key !== "t") clean.searchParams.delete(key);
    }
  } else {
    for (const key of Array.from(clean.searchParams.keys())) {
      if (/^utm_|^(fbclid|gclid|ref_src|ref_url)$/.test(key)) clean.searchParams.delete(key);
    }
  }
  return clean.href;
}

async function readLink(file: string): Promise<LinkEntry | null> {
  const { data, content } = grayMatter(fs.readFileSync(path.join(DIR, file), "utf8"));
  // The URL is the `url` property, or else the first URL in the body.
  let rawUrl = typeof data.url === "string" ? data.url.trim() : "";
  if (!rawUrl) {
    const m = content.match(URL_RE);
    if (!m) {
      console.warn(`[links] ${file} has no url; skipping`);
      return null;
    }
    rawUrl = m[0];
  }
  // Whatever is left once the URL is removed is the commentary.
  const body = stripUrl(content, rawUrl);

  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    console.warn(`[links] ${file} has an invalid url (${rawUrl}); skipping`);
    return null;
  }
  rawUrl = cleanUrl(u);
  u = new URL(rawUrl);

  const videoId = youtubeId(u);
  const kind: LinkKind = videoId ? "youtube" : isXPost(u) ? "x" : "article";
  // A `title` property wins; otherwise a note you've renamed. The share sheet's
  // default names ("Post by @thdxr on X", "Untitled 2") don't count.
  const noteName = file.replace(/\.md$/, "");
  const defaultName = /^(Post by @\S+ on X|Untitled)( \d+)?$/i.test(noteName);
  const custom = data.title ? String(data.title) : defaultName ? "" : noteName;
  const preview =
    kind === "youtube" ? await previewYoutube(rawUrl) : kind === "x" ? await previewX(rawUrl) : await previewArticle(rawUrl);
  const host = u.hostname.replace(/^www\./, "");

  const date = contentDate(data.date, path.join(DIR, file));
  const slug = linkAnchor(noteName);
  const title = custom || preview?.title || (kind === "x" ? "" : host);
  const description = preview?.description ?? "";
  const comment = body.trim() ? await markdownToHtml(body) : "";
  return {
    slug,
    date,
    url: rawUrl,
    kind,
    videoId,
    title,
    heading: custom && custom !== preview?.title ? custom : "",
    source: preview?.source || host,
    description,
    post: preview?.post ?? null,
    comment,
    // X posts have no title, so use the start of the post itself.
    displayTitle:
      title || (description.length > 90 ? `${description.slice(0, 90).trimEnd()}…` : description) || rawUrl,
    href: comment ? `/links/${slug}` : rawUrl,
  };
}

export async function getAllLinks(): Promise<LinkEntry[]> {
  if (!fs.existsSync(DIR)) return [];
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".md"));
  const links = (await Promise.all(files.map(readLink))).filter((l): l is LinkEntry => l !== null);
  return links.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function getLinkBySlug(slug: string): Promise<LinkEntry | null> {
  if (!fs.existsSync(DIR)) return null;
  const file = fs.readdirSync(DIR).find((f) => f.endsWith(".md") && linkAnchor(f.replace(/\.md$/, "")) === slug);
  return file ? readLink(file) : null;
}
