import fs from "fs";
import path from "path";
import grayMatter from "gray-matter";
import type PostType from "../interfaces/post";
import { slugFromFileName } from "./slug";
import { contentDate } from "./contentDate";

// Pushed from the Blog vault by the Enveloppe Obsidian plugin — don't edit by hand.
// "posts" are regular posts; "til" are short Today-I-Learned notes.
export type ContentKind = "posts" | "til";

const dirFor = (kind: ContentKind) => path.join(process.cwd(), "content", kind);

function readEntry(kind: ContentKind, file: string): PostType {
  const filePath = path.join(dirFor(kind), file);
  const { data, content } = grayMatter(fs.readFileSync(filePath, "utf8"));
  const date = contentDate(data.date, filePath);
  const slug = slugFromFileName(file);
  return {
    slug,
    title: data.title ? String(data.title) : file.replace(/\.md$/, ""),
    date,
    excerpt: data.excerpt ?? "",
    labels: Array.isArray(data.tags) ? data.tags.map(String) : [],
    content,
    // Optional custom preview image; otherwise the generated card is used.
    ...(typeof data.ogImage === "string" && data.ogImage.trim() && { ogImage: { url: data.ogImage.trim() } }),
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
  // Only allow slugs that map to a real file (no path traversal).
  if (!fs.existsSync(dir)) return null;
  const file = fs.readdirSync(dir).find((f) => f.endsWith(".md") && slugFromFileName(f) === slug);
  return file ? readEntry(kind, file) : null;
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
