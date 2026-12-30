import { format, parseISO } from "date-fns";
import Link from "next/link";
import Layout from "../../components/layout";
import LinkPreview from "../../components/link-preview";
import markdownStyles from "../../components/markdown-styles.module.css";
import { getAllLinks, getLinkBySlug, type LinkEntry } from "../../lib/linksApi";
import { SITE_URL, ogImageUrl } from "../../lib/constants";

type Props = {
  link: LinkEntry;
};

/**
 * A shared link with its commentary. The /links list only sends readers here
 * when there is commentary, but every link gets a page so vault links to a
 * link note always resolve.
 */
export default function LinkPage({ link }: Props) {
  const plain = link.comment.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return (
    <Layout
      meta={{
        title: link.displayTitle,
        description: plain.slice(0, 160) || `${link.displayTitle}, shared by Aamir Jawaid.`,
        canonicalUrl: `${SITE_URL}/links/${link.slug}`,
        ogImage: ogImageUrl(`/links/${link.slug}`),
        ogType: "article",
        publishedTime: link.date,
      }}
    >
      <article className="max-w-2xl mx-auto mb-32 mt-20 flex flex-col gap-6">
        <div className="text-center">
          <Link
            href="/links"
            className="text-sm text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
          >
            ← links
          </Link>
        </div>
        <header className="text-center">
          {link.heading && (
            <h1 data-bird-home className="text-3xl md:text-4xl font-bold tracking-tight leading-tight mb-3">{link.heading}</h1>
          )}
          {link.date && (
            <p className="text-stone-500 dark:text-stone-400">{format(parseISO(link.date), "MMMM d, yyyy")}</p>
          )}
        </header>
        <LinkPreview link={link} />
        {link.comment && (
          <div className="prose dark:prose-invert max-w-none">
            <div className={markdownStyles["markdown"]} dangerouslySetInnerHTML={{ __html: link.comment }} />
          </div>
        )}
      </article>
    </Layout>
  );
}

export async function getStaticProps({ params }: { params: { slug: string } }) {
  const link = await getLinkBySlug(params.slug);
  if (!link) return { notFound: true };
  return { props: { link } };
}

export async function getStaticPaths() {
  const links = await getAllLinks();
  return {
    paths: links.map((link) => ({ params: { slug: link.slug } })),
    fallback: false,
  };
}
