import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";

/**
 * Posts are pushed from the Blog vault by the Enveloppe Obsidian plugin, which
 * writes links as repo paths. Map those to site URLs:
 *
 *   /content/posts/<slug>.md#x  -> /posts/<slug>#x
 *   /content/til/<slug>.md      -> /til/<slug>
 *   /public/images/a.png        -> /images/a.png   (Next serves public/ at /)
 *
 * Enveloppe also turns `![[a.png|600]]` into `![600](...)`, so a purely
 * numeric alt (600 or 600x400) becomes the image width.
 */
const CONTENT_LINK = /^\/content\/(posts|til)\/([^#?]+?)(?:\.md)?([#?].*)?$/;
const SIZE_ALT = /^(\d+)(?:x(\d+))?$/;

function rewrite(url: string): string {
  const content = url.match(CONTENT_LINK);
  if (content) return `/${content[1]}/${content[2]}${content[3] ?? ""}`;
  if (url.startsWith("/public/")) return url.slice("/public".length);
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
        }
      }
    });
  };
}
