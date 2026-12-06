import { format, parseISO } from "date-fns";
import Head from "next/head";
import Link from "next/link";
import Layout from "../components/layout";
import { getAllPosts, getAllTils } from "../lib/postsApi";
import { getAllLinks } from "../lib/linksApi";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, AUTHOR_NAME } from "../lib/constants";

/** How many posts, TILs and links the homepage shows under the pinned post. */
const RECENT_COUNT = 10;

type Kind = "post" | "til" | "link";

type FeedItem = {
  kind: Kind;
  key: string;
  date: string;
  title: string;
  href: string;
  /** Posts: excerpt. Links: where it's from. */
  detail: string;
};

type Props = {
  /** The newest post, pinned above the feed. */
  latest: FeedItem | null;
  items: FeedItem[];
  recentPosts: { title: string; slug: string; date: string; excerpt: string }[];
};

const LABEL: Record<Kind, string> = { post: "Post", til: "TIL", link: "Link" };
/** Each kind's label links to that kind's full list. */
const LIST_PAGE: Record<Kind, string> = { post: "/posts", til: "/til", link: "/links" };
const labelLink =
  "uppercase tracking-wider text-xs text-stone-400 dark:text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:underline underline-offset-4 transition-colors";
const muted = "text-sm text-stone-500 dark:text-stone-400";
const feedTitle =
  "text-stone-900 dark:text-stone-100 hover:text-stone-600 dark:hover:text-stone-400 transition-colors";

function Item({ item, featured = false }: { item: FeedItem; featured?: boolean }) {
  const date = format(parseISO(item.date), "MMM d, yyyy");
  const tag = (
    <Link href={LIST_PAGE[item.kind]} className={`inline-block w-10 shrink-0 ${labelLink}`}>
      {LABEL[item.kind]}
    </Link>
  );

  // The pinned post carries the page: bigger title, with the excerpt underneath.
  if (featured) {
    return (
      <li className="flex flex-col">
        <Link
          href={item.href}
          className="text-xl font-semibold text-stone-900 dark:text-stone-100 hover:text-stone-600 dark:hover:text-stone-400 transition-colors"
        >
          {item.title}
        </Link>
        {item.detail && <p className="mt-1 text-stone-600 dark:text-stone-300">{item.detail}</p>}
        <span className={`mt-1 ${muted}`}>{date}</span>
      </li>
    );
  }

  // Everything else in the feed stays to one quiet line.
  return (
    <li className="flex items-baseline gap-3">
      {tag}
      <span className="min-w-0">
        {/* A link without commentary goes straight to the page it points at. */}
        {/^https?:\/\//.test(item.href) ? (
          <a href={item.href} target="_blank" rel="noopener noreferrer" className={feedTitle}>
            {item.title} <span className={muted}>↗</span>
          </a>
        ) : (
          <Link href={item.href} className={feedTitle}>
            {item.title}
          </Link>
        )}
        <span className={`ml-2 ${muted}`}>
          {item.detail ? `${item.detail} · ` : ""}
          {date}
        </span>
      </span>
    </li>
  );
}

export default function Index({ latest, items, recentPosts }: Props) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    author: { "@type": "Person", name: AUTHOR_NAME },
    blogPost: recentPosts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: `${SITE_URL}/posts/${post.slug}`,
      datePublished: post.date,
      ...(post.excerpt && { description: post.excerpt }),
    })),
  };

  return (
    <Layout meta={{ canonicalUrl: SITE_URL }} isIndexPage>
      <Head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </Head>
      <section className="md:mx-48 flex flex-col gap-12 py-8">
        <div>
          <p className="mb-12">
            <em>
              Hi! I'm Aamir. I write code sometimes professionally, sometimes for fun. This blog is
              where I dump things I've learned, ideas I'm curious about, and whatever nonsense I
              convinced myself was worth sharing.
            </em>
          </p>
          {latest && (
            <>
              <h2 className="mb-4">
                <Link href="/posts" className={labelLink}>
                  Latest post
                </Link>
              </h2>
              <ul className="mb-12">
                <Item item={latest} featured />
              </ul>
            </>
          )}
          <h2 className={`mb-6 uppercase tracking-wider text-xs ${muted}`}>Recently</h2>
          <ul className="flex flex-col gap-6">
            {items.map((item) => (
              <Item key={item.key} item={item} />
            ))}
          </ul>
        </div>
      </section>
    </Layout>
  );
}

export const getStaticProps = async () => {
  const [posts, tils, links] = await Promise.all([getAllPosts(), getAllTils(), getAllLinks()]);

  const newest = posts[0];
  const latest: FeedItem | null = newest
    ? {
        kind: "post",
        key: `post-${newest.slug}`,
        date: newest.date,
        title: newest.title,
        href: `/posts/${newest.slug}`,
        detail: newest.excerpt,
      }
    : null;

  const items: FeedItem[] = [
    // Every post but the pinned one.
    ...posts.slice(1).map((p) => ({
      kind: "post" as const,
      key: `post-${p.slug}`,
      date: p.date,
      title: p.title,
      href: `/posts/${p.slug}`,
      detail: "",
    })),
    ...tils.map((t) => ({
      kind: "til" as const,
      key: `til-${t.slug}`,
      date: t.date,
      title: t.title,
      href: `/til/${t.slug}`,
      detail: "",
    })),
    ...links.map((l) => ({
      kind: "link" as const,
      key: `link-${l.slug}`,
      date: l.date,
      title: l.displayTitle,
      href: l.href,
      detail: l.source,
    })),
  ]
    .filter((i) => i.date)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, RECENT_COUNT);

  const recentPosts = posts
    .slice(0, 10)
    .map(({ title, slug, date, excerpt }) => ({ title, slug, date, excerpt }));

  return { props: { latest, items, recentPosts } };
};
