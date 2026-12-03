/**
 * URL slug for a content file. Notes without a `slug` in their frontmatter are
 * uploaded by Enveloppe under their vault name ("My New Post.md"), so turn that
 * into "my-new-post". Already-clean names (all existing posts) pass unchanged.
 */
export function slugFromFileName(name: string): string {
  return name
    .replace(/\.md$/, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // café -> cafe
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9_!-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
