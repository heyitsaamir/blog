import type { Element, ElementContent, Root } from "hast";
import { visit } from "unist-util-visit";

/**
 * Turn an image followed by text on the very next line (same paragraph, no
 * blank line between) into a figure with a caption:
 *
 *   ![](/images/a.png)
 *   The caption goes here.
 *
 * becomes
 *
 *   <figure><img src="/images/a.png"><figcaption>The caption goes here.</figcaption></figure>
 *
 * An image with a blank line after it is left alone. The image may also be
 * wrapped in a link.
 */
const isBlank = (n: ElementContent) => n.type === "text" && n.value.trim() === "";

const isImage = (n: ElementContent): n is Element =>
  n.type === "element" &&
  (n.tagName === "img" ||
    (n.tagName === "a" &&
      n.children.filter((c) => !isBlank(c)).length === 1 &&
      n.children.some((c) => c.type === "element" && c.tagName === "img")));

export default function rehypeImageCaptions() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "p") return;
      const kids = node.children;
      const first = kids.findIndex((c) => !isBlank(c));
      if (first === -1 || !isImage(kids[first])) return;

      // The image must be followed by a line break, then the caption.
      const next = kids[first + 1];
      let rest: ElementContent[];
      if (next?.type === "text" && next.value.startsWith("\n")) {
        const remainder = next.value.replace(/^\s+/, "");
        rest = [...(remainder ? [{ ...next, value: remainder }] : []), ...kids.slice(first + 2)];
      } else if (next?.type === "element" && next.tagName === "br") {
        rest = kids.slice(first + 2);
        while (rest.length && isBlank(rest[0])) rest = rest.slice(1);
      } else {
        return;
      }
      while (rest.length && isBlank(rest[rest.length - 1])) rest = rest.slice(0, -1);
      if (rest.length === 0) return;

      node.tagName = "figure";
      node.properties = {};
      node.children = [
        kids[first],
        { type: "element", tagName: "figcaption", properties: {}, children: rest },
      ];
    });
  };
}
