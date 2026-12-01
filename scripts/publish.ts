/**
 * Publishes posts from a dedicated notes vault into this repo.
 * Only the folder in VAULT_PATH (set in .env) is ever read.
 *
 * Any note in the vault with `publish: true` in its frontmatter is published.
 * Notes inside the vault's `TIL/` folder become TILs (/til/<slug>); every
 * other note becomes a post (/posts/<slug>). Notes in `Templates/` are skipped.
 * This script makes `content/{posts,til}/` and `public/{posts,til}/` an exact
 * mirror of those notes, then commits and pushes (which triggers a Netlify deploy).
 *
 *   npm run publish              # sync, commit, push
 *   npm run publish -- --dry-run # show what would happen, write nothing
 *   npm run publish -- --no-push # sync + commit, but don't push
 *
 * Frontmatter:
 *   publish: true          (required)
 *   date: 2026-11-30       (required)
 *   title: ...             (defaults to the note's filename)
 *   slug: ...              (defaults to slugified title; keep it stable once published)
 *   excerpt: ...
 *   tags: [tech]
 *
 * Body conversions:
 *   ![[image.png]] / ![[image.png|400]] / ![[image.png|alt text|400]]
 *       -> image copied to public/<kind>/<slug>/ and embedded
 *   ![alt](relative/image.png)  -> same, resolved by filename
 *   [[Note]] / [[Note|label]]   -> link to that post/TIL if it's published, else plain text
 *
 * The vault is the source of truth: never edit content/ by hand.
 */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import grayMatter from "gray-matter";
import slugify from "slugify";

const REPO = path.resolve(__dirname, "..");
// VAULT_PATH comes from .env (gitignored; loaded by `npm run publish`) so the
// vault's location is never committed.
const VAULT = process.env.VAULT_PATH?.replace(/^~(?=\/)/, process.env.HOME ?? "~") ?? "";
const KINDS = ["posts", "til"] as const;
type Kind = (typeof KINDS)[number];
const TIL_FOLDER = "til"; // top-level vault folder (case-insensitive) holding TILs
const TEMPLATES_FOLDER = "templates";
const IGNORED_DIRS = new Set([".obsidian", ".trash", ".git", "node_modules"]);
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|avif)$/i;

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const NO_PUSH = args.has("--no-push");

type Note = {
  kind: Kind;
  file: string;
  name: string; // filename without .md
  data: Record<string, unknown>;
  body: string;
  title: string;
  slug: string;
};

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") && entry.isDirectory()) continue;
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function toIsoDate(value: unknown): string | null {
  if (value instanceof Date && !isNaN(value.getTime())) return value.toISOString();
  if (typeof value === "string" && !isNaN(new Date(value).getTime())) return value;
  return null;
}

function webSafeName(file: string) {
  const ext = path.extname(file).toLowerCase();
  const base = path
    .basename(file, path.extname(file))
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (base || "image") + ext;
}

function fail(msg: string): never {
  console.error(`\n✗ ${msg}`);
  process.exit(1);
}

function main() {
  if (!VAULT) fail("VAULT_PATH is not set. Add it to .env (see .env.example).");
  if (!fs.existsSync(VAULT)) fail(`Vault not found at VAULT_PATH=${VAULT}`);

  const files = walk(VAULT);
  // Obsidian resolves links/embeds by filename, so index every file by basename.
  const byName = new Map<string, string>();
  for (const f of files) {
    byName.set(path.basename(f).toLowerCase(), f);
    if (f.endsWith(".md")) byName.set(path.basename(f, ".md").toLowerCase(), f);
  }

  const notes: Note[] = [];
  const errors: string[] = [];
  for (const file of files) {
    if (!file.endsWith(".md") || file.endsWith(".excalidraw.md")) continue;
    const topFolder = rel(file).split(path.sep)[0].toLowerCase();
    if (topFolder === TEMPLATES_FOLDER) continue;
    const kind: Kind = topFolder === TIL_FOLDER ? "til" : "posts";
    const raw = fs.readFileSync(file, "utf8");
    if (!raw.startsWith("---")) continue;
    let parsed;
    try {
      parsed = grayMatter(raw);
    } catch (e) {
      // Only complain about broken frontmatter if the note looks like it wants publishing.
      if (/^publish:\s*true/m.test(raw)) errors.push(`${rel(file)}: invalid frontmatter`);
      continue;
    }
    if (parsed.data.publish !== true) continue;

    const name = path.basename(file, ".md");
    const title = String(parsed.data.title ?? name);
    const slug = String(parsed.data.slug ?? slugify(title, { lower: true, strict: true }));
    if (!toIsoDate(parsed.data.date)) errors.push(`${rel(file)}: missing or invalid \`date\``);
    notes.push({ kind, file, name, data: parsed.data, body: parsed.content, title, slug });
  }

  const seen = new Map<string, string>();
  for (const n of notes) {
    const key = `${n.kind}/${n.slug}`;
    const prev = seen.get(key);
    if (prev) errors.push(`duplicate slug "${n.slug}" in ${rel(prev)} and ${rel(n.file)}`);
    seen.set(key, n.file);
  }
  if (errors.length) fail(`Can't publish:\n  ${errors.join("\n  ")}`);

  const urlByNote = new Map(notes.map((n) => [n.name.toLowerCase(), `/${n.kind}/${encodeURIComponent(n.slug)}`]));
  const outputs = new Map<string, string>(); // repo-relative path -> source (string content or file path)
  const copies = new Map<string, string>(); // repo-relative dest -> absolute src
  const warnings: string[] = [];

  for (const note of notes) {
    const warn = (msg: string) => warnings.push(`${note.name}: ${msg}`);

    const embedImage = (target: string, alt: string, width?: string) => {
      const src = byName.get(path.basename(target).toLowerCase());
      if (!src) {
        warn(`image not found: ${target}`);
        return "";
      }
      const dest = `public/${note.kind}/${note.slug}/${webSafeName(src)}`;
      copies.set(dest, src);
      const url = "/" + dest.replace(/^public\//, "").split("/").map(encodeURIComponent).join("/");
      const altAttr = alt.replace(/"/g, "&quot;");
      return width
        ? `<img src="${url}" alt="${altAttr}" width="${width}" />`
        : `![${alt}](${url})`;
    };

    const convert = (text: string) =>
      text
        // ![[file.png]], ![[file.png|400]], ![[file.png|alt|400]], ![[file.png|400x300]]
        .replace(/!\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/g, (_m, target: string, opts?: string) => {
          target = target.trim();
          if (!IMAGE_EXT.test(target)) {
            warn(`dropped non-image embed ![[${target}]] (export drawings to PNG/SVG and embed those)`);
            return "";
          }
          const parts = (opts ?? "").split("|").map((s) => s.trim()).filter(Boolean);
          const size = parts.find((p) => /^\d+(x\d+)?$/.test(p));
          const alt = parts.find((p) => p !== size) ?? "";
          return embedImage(target, alt, size?.split("x")[0]);
        })
        // ![alt](relative.png) — leave absolute URLs alone
        .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt: string, target: string) => {
          if (/^(https?:)?\/\//.test(target) || target.startsWith("/")) return m;
          return embedImage(decodeURIComponent(target), alt);
        })
        // [[Note]], [[Note|label]], [[Note#Heading|label]]
        // Also [[Folder/Note]] and [[Note.md]] — Obsidian inserts paths when names collide.
        .replace(/\[\[([^\]|#]*)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g, (_m, target: string, heading?: string, label?: string) => {
          // [[#Heading]] points within the same note; headings have no anchors, so keep the text.
          if (!target.trim()) return (label ?? heading?.slice(1) ?? "").trim();
          const key = path.basename(target.trim(), ".md").toLowerCase();
          const text = (label ?? path.basename(target.trim(), ".md")).trim();
          const url = urlByNote.get(key);
          if (!url) {
            if (byName.has(key)) warn(`[[${target}]] isn't published; rendered as plain text`);
            return text;
          }
          return `[${text}](${url})`;
        });

    // Don't touch anything inside fenced code blocks or inline code.
    const body = stripEditorCruft(note.body, note.title)
      .split(/(^```[\s\S]*?^```|`[^`\n]+`)/m)
      .map((chunk, i) => (i % 2 === 1 ? chunk : convert(chunk)))
      .join("")
      .trim();

    const tags = note.data.tags;
    const frontmatter: Record<string, unknown> = {
      title: note.title,
      date: toIsoDate(note.data.date),
      excerpt: note.data.excerpt ? String(note.data.excerpt) : "",
      tags: Array.isArray(tags) ? tags.map(String) : typeof tags === "string" ? [tags] : [],
    };
    outputs.set(`content/${note.kind}/${note.slug}.md`, grayMatter.stringify(body + "\n", frontmatter));
  }

  // Mirror: compute what changes vs. what's on disk.
  const paths = KINDS.flatMap((k) => [`content/${k}`, `public/${k}`]);
  const existing = new Set(
    paths
      .map((p) => path.join(REPO, p))
      .filter((d) => fs.existsSync(d))
      .flatMap((d) => walk(d))
      .map((f) => path.relative(REPO, f)),
  );
  const desired = new Set(Array.from(outputs.keys()).concat(Array.from(copies.keys())));
  const removed = Array.from(existing).filter((f) => !desired.has(f));
  const changed = Array.from(desired).filter((f) => {
    const abs = path.join(REPO, f);
    if (!fs.existsSync(abs)) return true;
    const next = outputs.has(f) ? Buffer.from(outputs.get(f)!) : fs.readFileSync(copies.get(f)!);
    return !next.equals(fs.readFileSync(abs));
  });

  const tilCount = notes.filter((n) => n.kind === "til").length;
  console.log(`Found ${notes.length - tilCount} post(s) and ${tilCount} TIL(s) in the vault.`);
  for (const w of warnings) console.log(`  ⚠ ${w}`);
  for (const f of changed) console.log(`  ${existing.has(f) ? "~" : "+"} ${f}`);
  for (const f of removed) console.log(`  - ${f}`);
  if (!changed.length && !removed.length) {
    console.log("Nothing to publish — the site is up to date.");
    return;
  }
  if (DRY_RUN) {
    console.log("\n(dry run — nothing written)");
    return;
  }

  for (const f of removed) fs.rmSync(path.join(REPO, f));
  for (const f of changed) {
    const abs = path.join(REPO, f);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    if (outputs.has(f)) fs.writeFileSync(abs, outputs.get(f)!);
    else fs.copyFileSync(copies.get(f)!, abs);
  }
  for (const k of KINDS) removeEmptyDirs(path.join(REPO, "public", k));

  // Commit only the generated paths, so unrelated work in the repo is untouched.
  const git = (...a: string[]) => execFileSync("git", a, { cwd: REPO, stdio: "inherit" });
  // git rejects pathspecs that match nothing, so only pass dirs that exist or just got emptied.
  const touched = paths.filter(
    (p) => fs.existsSync(path.join(REPO, p)) || removed.some((f) => f.startsWith(p + "/")),
  );
  git("add", "-A", "--", ...touched);
  const titles = notes
    .filter((n) => changed.includes(`content/${n.kind}/${n.slug}.md`))
    .map((n) => (n.kind === "til" ? `TIL ${n.title}` : n.title));
  const summary = titles.length ? titles.join(", ") : "update content";
  git("commit", "-m", `publish: ${summary}`, "--", ...touched);
  if (NO_PUSH) {
    console.log("\nCommitted. Skipping push (--no-push).");
    return;
  }
  git("push");
  console.log("\n✓ Pushed. Netlify will deploy shortly.");
}

// iA Writer appends an authorship footer ("---\nAnnotations: ...") to the end
// of files, and drafts often start with "# Title" — neither belongs in the post.
function stripEditorCruft(body: string, title: string) {
  let out = body.replace(/\n-{3,}\s*\nAnnotations: [\s\S]*$/, "\n");
  const h1 = out.match(/^\s*# (.+)\n/);
  if (h1 && h1[1].trim().toLowerCase() === title.trim().toLowerCase()) out = out.slice(h1[0].length);
  return out;
}

function rel(file: string) {
  return path.relative(VAULT, file);
}

function removeEmptyDirs(dir: string) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) removeEmptyDirs(path.join(dir, entry.name));
  }
  if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
}

main();
