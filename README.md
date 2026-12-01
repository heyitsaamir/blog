# Blog

Next.js site whose posts live in a separate notes vault (Obsidian / iA Writer). The vault is the
source of truth; `content/posts/` and `public/posts/` are generated copies.

## Publishing

1. In any vault note, add frontmatter:

   ```yaml
   ---
   publish: true
   date: 2026-11-30
   title: My post          # optional, defaults to the filename
   slug: my-post           # optional, keep it stable once published
   excerpt: One-liner      # optional
   tags: [tech]            # optional
   ---
   ```

2. Run `npm run publish` (`-- --dry-run` to preview, `-- --no-push` to skip the push).

The script mirrors every `publish: true` note into the repo (copying embedded
images, converting `[[wikilinks]]`), commits only those paths, and pushes —
Netlify deploys from there. To unpublish, set `publish: false` and run it again.
Never edit `content/posts/` by hand; the next publish overwrites it.

## Setup

Copy `.env.example` to `.env` and set `VAULT_PATH` to the vault folder.
`.env` is gitignored, so the path never gets committed.
