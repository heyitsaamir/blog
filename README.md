# Blog

Next.js site. Posts are written in a separate Obsidian vault and pushed here by
the [Enveloppe](https://github.com/Enveloppe/obsidian-enveloppe) plugin. The vault
is the source of truth: never edit `content/` or `public/images/` by hand.

## Publishing

1. Create a note from the **Blog post** (or **TIL**) template:

   ```yaml
   ---
   publish: true
   date: 2026-12-01
   title: My post
   # URL comes from the note name ("My post" -> /posts/my-post); optional `slug:` overrides
   excerpt: One-liner
   tags: [tech]
   ---
   ```

2. Run **Enveloppe: Upload single current active note** (Mac or phone).

Enveloppe pushes the note to `content/posts/` (or `content/til/` for notes
in the vault's `TIL/` folder) and its images to `public/images/`, merges, and
Netlify deploys. To unpublish, set `publish: false` and run **Enveloppe: Purge
depublished and deleted files**.

Enveloppe writes links as repo paths (`/content/posts/x.md`, `/public/images/a.png`);
`lib/rehypeVaultLinks.ts` maps them to site URLs at render time.
