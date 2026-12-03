import fs from "fs";
import path from "path";
import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";
import { slugFromFileName } from "./slug";
import slugify from "slugify";

/**
 * Posts are pushed from the Blog vault by the Enveloppe Obsidian plugin, which
 * writes links as repo paths. Map those to site URLs:
 *
 *   /content/posts/<slug>.md#x  -> /posts/<slug>#x
 *   /content/til/<slug>.md      -> /til/<slug>
 *   /content/links/<slug>.md    -> /links#<slug>
 *   /public/images/a.png        -> /images/a.png   (Next serves public/ at /)
 *
 * Enveloppe also turns `![[a.png|600]]` into `![600](...)`, so a purely
 * numeric alt (600 or 600x400) becomes the image width.
 *
 * Enveloppe uploads attachments under their vault name ("Pasted image 1.png")
 * but may write the link slugified ("pasted-image-1.png"), so /public/ links
 * are resolved to the real file by comparing normalized names.
 */
const CONTENT_LINK = /^\/content\/(posts|til)\/([^#?]+?)(?:\.md)?([#?].*)?$/;
// A link to a shared link note goes to its spot on the /links page.
const LINKS_LINK = /^\/content\/links\/([^#?]+?)(?:\.md)?(?:[#?].*)?$/;
const SIZE_ALT = /^(\d+)(?:x(\d+))?$/;

const normalize = (name: string) => name.toLowerCase().replace(/[\s_-]+/g, "-");

function resolvePublic(urlPath: string): string {
  let decoded: string;
  try {
    decoded = decodeURI(urlPath);
  } catch {
    decoded = urlPath;
  }
  const dir = path.join(process.cwd(), "public", path.dirname(decoded));
  const want = path.basename(decoded);
  let name = want;
  if (!fs.existsSync(path.join(dir, want)) && fs.existsSync(dir)) {
    name = fs.readdirSync(dir).find((f) => normalize(f) === normalize(want)) ?? want;
  }
  return encodeURI(path.posix.join(path.posix.dirname(decoded), name));
}

function rewrite(url: string): string {
  const content = url.match(CONTENT_LINK);
  if (content) {
    let name = content[2];
    try {
      name = decodeURIComponent(name);
    } catch {}
    return `/${content[1]}/${slugFromFileName(name)}${content[3] ?? ""}`;
  }
  const link = url.match(LINKS_LINK);
  if (link) return `/links#${slugify(decodeURIComponent(link[1]), { lower: true, strict: true })}`;
  if (url.startsWith("/public/")) return resolvePublic(url.slice("/public".length));
  return url;
}

export default function rehypeVaultLinks() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      const props = node.properties ?? {};
      if (node.tagName === "a" && typeof props.href === "string") {
        props.href = rewrite(props.href);
      }
      if (node.tagName === "img" && typeof props.src === "string") {
        props.src = rewrite(props.src);
        const size = typeof props.alt === "string" ? props.alt.match(SIZE_ALT) : null;
        if (size) {
          props.width = size[1];
          if (size[2]) props.height = size[2];
          props.alt = "";
        } else if (typeof props.alt === "string" && /\.(png|jpe?g|gif|webp|svg)$/i.test(props.alt)) {
          props.alt = ""; // a bare filename isn't useful alt text
        }
      }
    });
  };
}
