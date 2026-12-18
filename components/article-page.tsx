import Head from "next/head";
import Link from "next/link";
import Layout from "./layout";
import PostBody from "./post-body";
import PostHeader from "./post-header";
import type PostType from "../interfaces/post";
import { SITE_URL, SITE_NAME, AUTHOR_NAME, ogImageUrl } from "../lib/constants";

type Props = {
  post: PostType;
  /** URL prefix the post lives under, e.g. "/posts" or "/til". */
  basePath: string;
  /** Optional link shown above the article, e.g. back to the TIL list. */
  backLink?: { href: string; label: string };
};

/** Shared rendering for a single post or TIL. `post.content` must already be HTML. */
export default function ArticlePage({ post, basePath, backLink }: Props) {
  const canonicalUrl = `${SITE_URL}${basePath}/${post.slug}`;
  const description = post.excerpt || `${post.title} - Read more on ${SITE_NAME}`;
  // A frontmatter `ogImage` wins; otherwise the card generated before the build.
  const custom = post.ogImage?.url;
  const image = custom
    ? custom.startsWith("/") ? `${SITE_URL}${custom}` : custom
    : ogImageUrl(`${basePath}/${post.slug}`);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description,
    author: { "@type": "Person", name: AUTHOR_NAME },
    publisher: { "@type": "Person", name: AUTHOR_NAME },
    datePublished: post.date,
    dateModified: post.date,
    mainEntityOfPage: { "@type": "WebPage", "@id": canonicalUrl },
    url: canonicalUrl,
    image,
    ...(post.labels?.length && { keywords: post.labels.join(", ") }),
  };

  return (
    <Layout
      meta={{
        title: post.title,
        description,
        ogImage: image,
        ogType: "article",
        canonicalUrl,
        publishedTime: post.date,
        tags: post.labels,
      }}
    >
      <article className="mb-32 mt-20">
        <Head>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
          />
        </Head>
        {backLink && (
          <div className="max-w-2xl mx-auto mb-6 text-center">
            <Link
              href={backLink.href}
              className="text-sm text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
            >
              {backLink.label}
            </Link>
          </div>
        )}
        <PostHeader
          title={post.title}
          coverImage={post.coverImage}
          date={post.date}
          labels={post.labels}
        />
        <PostBody content={post.content} />
      </article>
    </Layout>
  );
}
