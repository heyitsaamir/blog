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
 *   title: ...              # optional: otherwise fetched from the page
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
  /** Channel, X handle, or site name. */
  source: string;
  description: string;
  /** YouTube video id, when kind is "youtube". */
  videoId: string | null;
  /** HTML of the commentary. */
  comment: string;
};

/** The anchor a link note gets on /links, from its file name. */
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

type Preview = { title: string; source: string; description: string };

async function previewYoutube(url: string): Promise<Preview | null> {
  const data = await fetchJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
  if (!data?.title) return null;
  return { title: data.title, source: data.author_name ?? "YouTube", description: "" };
}

async function previewX(url: string): Promise<Preview | null> {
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

async function readLink(file: string): Promise<LinkEntry | null> {
  const { data, content } = grayMatter(fs.readFileSync(path.join(DIR, file), "utf8"));
  let body = content;
  let rawUrl = typeof data.url === "string" ? data.url.trim() : "";
  if (!rawUrl) {
    // Share-sheet notes are often just the URL: take the first one, and drop it
    // from the commentary if it was alone on its line.
    const m = body.match(URL_RE);
    if (!m) {
      console.warn(`[links] ${file} has no url; skipping`);
      return null;
    }
    rawUrl = m[0];
    body = body
      .split("\n")
      .filter((line) => line.trim().replace(/^<|>$/g, "") !== rawUrl)
      .join("\n");
  }

  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    console.warn(`[links] ${file} has an invalid url (${rawUrl}); skipping`);
    return null;
  }

  const videoId = youtubeId(u);
  const kind: LinkKind = videoId ? "youtube" : isXPost(u) ? "x" : "article";
  const preview =
    kind === "youtube" ? await previewYoutube(rawUrl) : kind === "x" ? await previewX(rawUrl) : await previewArticle(rawUrl);
  const host = u.hostname.replace(/^www\./, "");

  const date = contentDate(data.date, path.join(DIR, file));
  return {
    slug: linkAnchor(file.replace(/\.md$/, "")),
    date,
    url: rawUrl,
    kind,
    videoId,
    title: (data.title ? String(data.title) : preview?.title) || (kind === "x" ? "" : host),
    source: preview?.source || host,
    description: preview?.description ?? "",
    comment: body.trim() ? await markdownToHtml(body) : "",
  };
}

export async function getAllLinks(): Promise<LinkEntry[]> {
  if (!fs.existsSync(DIR)) return [];
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".md"));
  const links = (await Promise.all(files.map(readLink))).filter((l): l is LinkEntry => l !== null);
  return links.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
