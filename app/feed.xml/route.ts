import { getAllPosts, getAllTils } from "../../lib/postsApi";
import markdownToHtml from "../../lib/markdownToHtml";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, AUTHOR_NAME } from "../../lib/constants";

// Built once at `next build` (the dates come from git history, which isn't
// available at runtime), and served as a static file after that.
export const dynamic = "force-static";

const FEED_URL = `${SITE_URL}/feed.xml`;

const escapeXml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

// Inside CDATA only "]]>" needs care.
const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;

/** Feed readers have no base URL, so make site-relative src/href absolute. */
const absolutize = (html: string) =>
  html.replace(/(\s(?:src|href|srcset|poster)=["'])\/(?!\/)/g, `$1${SITE_URL}/`);

type Item = { title: string; url: string; date: string; excerpt: string; html: string; tags: string[] };

function renderItem(item: Item): string {
  return `
    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.url)}</link>
      <guid isPermaLink="true">${escapeXml(item.url)}</guid>
      <pubDate>${new Date(item.date).toUTCString()}</pubDate>
      <dc:creator>${escapeXml(AUTHOR_NAME)}</dc:creator>
      ${item.tags.map((t) => `<category>${escapeXml(t)}</category>`).join("")}
      ${item.excerpt ? `<description>${escapeXml(item.excerpt)}</description>` : ""}
      <content:encoded>${cdata(item.html)}</content:encoded>
    </item>`;
}

export async function GET() {
  const [posts, tils] = await Promise.all([getAllPosts(), getAllTils()]);
  const entries = [
    ...posts.map((p) => ({ ...p, url: `${SITE_URL}/posts/${p.slug}` })),
    ...tils.map((t) => ({ ...t, url: `${SITE_URL}/til/${t.slug}` })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const items = await Promise.all(
    entries.map(async (e) => ({
      title: e.title,
      url: e.url,
      date: e.date,
      excerpt: e.excerpt,
      tags: e.labels,
      html: absolutize(await markdownToHtml(e.content || "")),
    }))
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(SITE_NAME)}</title>
    <link>${SITE_URL}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>en-us</language>
    <atom:link href="${FEED_URL}" rel="self" type="application/rss+xml" />
    ${items.length ? `<lastBuildDate>${new Date(items[0].date).toUTCString()}</lastBuildDate>` : ""}
    <image>
      <url>${SITE_URL}/favicon/android-chrome-192x192.png</url>
      <title>${escapeXml(SITE_NAME)}</title>
      <link>${SITE_URL}</link>
    </image>
    ${items.map(renderItem).join("")}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
