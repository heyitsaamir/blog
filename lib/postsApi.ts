import fs from "fs";
import path from "path";
import grayMatter from "gray-matter";
import type PostType from "../interfaces/post";

// Pushed from the Blog vault by the Enveloppe Obsidian plugin — don't edit by hand.
// "posts" are regular posts; "til" are short Today-I-Learned notes.
export type ContentKind = "posts" | "til";

const dirFor = (kind: ContentKind) => path.join(process.cwd(), "content", kind);

function readEntry(kind: ContentKind, file: string): PostType {
  const { data, content } = grayMatter(fs.readFileSync(path.join(dirFor(kind), file), "utf8"));
  const date = data.date instanceof Date ? data.date.toISOString() : String(data.date);
  const slug = file.replace(/\.md$/, "");
  return {
    slug,
    title: data.title ? String(data.title) : slug,
    date,
    excerpt: data.excerpt ?? "",
    labels: Array.isArray(data.tags) ? data.tags.map(String) : [],
    content,
  };
}

function getAll(kind: ContentKind): PostType[] {
  const dir = dirFor(kind);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => readEntry(kind, f))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

function getBySlug(kind: ContentKind, slug: string): PostType | null {
  const dir = dirFor(kind);
  const file = `${slug}.md`;
  // Only allow slugs that map to a real file (no path traversal).
  if (!fs.existsSync(dir) || !fs.readdirSync(dir).includes(file)) return null;
  return readEntry(kind, file);
}

export async function getAllPosts(): Promise<PostType[]> {
  return getAll("posts");
}

export async function getPostBySlug(slug: string): Promise<PostType | null> {
  return getBySlug("posts", slug);
}

export async function getAllTils(): Promise<PostType[]> {
  return getAll("til");
}

export async function getTilBySlug(slug: string): Promise<PostType | null> {
  return getBySlug("til", slug);
}
