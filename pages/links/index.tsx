import { format, parseISO } from "date-fns";
import Link from "next/link";
import Layout from "../../components/layout";
import { getAllLinks, type LinkEntry } from "../../lib/linksApi";
import { SITE_URL } from "../../lib/constants";

type Props = {
  links: LinkEntry[];
};

const titleClass =
  "text-lg text-stone-900 dark:text-stone-100 hover:text-stone-600 dark:hover:text-stone-400 transition-colors";
const muted = "text-sm text-stone-500 dark:text-stone-400";

export default function LinksIndex({ links }: Props) {
  return (
    <Layout
      meta={{
        title: "Links",
        description: "Articles, videos and posts Aamir Jawaid found worth sharing.",
        canonicalUrl: `${SITE_URL}/links`,
      }}
      isIndexPage
    >
      <section className="md:mx-48 flex flex-col gap-12 py-8">
        <div>
          <p className="mb-12">
            <em>Links: articles, videos and posts I found worth passing along.</em>
          </p>
          {links.length === 0 ? (
            <p className={muted}>Nothing here yet.</p>
          ) : (
            <ul className="flex flex-col gap-6">
              {links.map((link) => (
                <li key={link.slug} className="flex flex-col">
                  {/* With commentary, the title opens its own page; otherwise it goes straight to the link. */}
                  {link.comment ? (
                    <Link href={link.href} className={titleClass}>
                      {link.displayTitle}
                    </Link>
                  ) : (
                    <a href={link.href} target="_blank" rel="noopener noreferrer" className={titleClass}>
                      {link.displayTitle} <span className={muted}>↗</span>
                    </a>
                  )}
                  <span className={muted}>
                    {link.source}
                    {link.date && ` · ${format(parseISO(link.date), "MMMM d, yyyy")}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </Layout>
  );
}

export const getStaticProps = async () => {
  const links = await getAllLinks();
  return { props: { links } };
};
