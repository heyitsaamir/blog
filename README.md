# Blog

Next.js site. Posts are written in a separate Obsidian vault and pushed here by
the [Enveloppe](https://github.com/Enveloppe/obsidian-enveloppe) plugin. The vault
is the source of truth: never edit `content/` or `public/images/` by hand.

## Publishing

Enveloppe runs in "share all" mode: every note in the vault is published except
those in `Drafts/` or `Templates/`, `AGENTS.md`, and notes whose file name starts
with `DRAFT `. The `publish:` property is ignored. Because this repo is public,
anything uploaded is public even if the site doesn't show it.

1. Write a note (the **Blog post** and **TIL** templates are optional):

   ```yaml
   ---
   date: 2026-12-01   # optional: defaults to when the note was first published
   title: My post     # optional: defaults to the note's name
   # URL comes from the note name ("My post" -> /posts/my-post); optional `slug:` overrides
   excerpt: One-liner
   tags: [tech]
   ---
   ```

   A note in `Links/` needs only a URL (as `url:` or in the body).

2. Run **Enveloppe: Upload single current active note** (Mac or phone).

Enveloppe pushes the note to `content/posts/` (or `content/til/` and
`content/links/` for notes in the vault's `TIL/` and `Links/` folders) and its
images to `public/images/`, merges, and Netlify deploys. To unpublish, move the
note to `Drafts/` (or delete it) and run **Enveloppe: Purge depublished and
deleted files**.

Enveloppe writes links as repo paths (`/content/posts/x.md`, `/public/images/a.png`);
`lib/rehypeVaultLinks.ts` maps them to site URLs at render time.
