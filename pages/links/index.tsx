import { format, parseISO } from "date-fns";
import Layout from "../../components/layout";
import markdownStyles from "../../components/markdown-styles.module.css";
import { getAllLinks, type LinkEntry } from "../../lib/linksApi";
import { SITE_URL } from "../../lib/constants";

type Props = {
  links: LinkEntry[];
};

const muted = "text-sm text-stone-500 dark:text-stone-400";
const card =
  "block rounded-lg border border-stone-200 dark:border-stone-700 hover:border-stone-400 dark:hover:border-stone-500 transition-colors";

function Preview({ link }: { link: LinkEntry }) {
  if (link.kind === "youtube" && link.videoId) {
    return (
      <div className="flex flex-col gap-2">
        <div className="relative w-full overflow-hidden rounded-lg" style={{ aspectRatio: "16 / 9" }}>
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${link.videoId}`}
            title={link.title}
            loading="lazy"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
        <a href={link.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
          {link.title} <span className={muted}>· {link.source}</span>
        </a>
      </div>
    );
  }

  if (link.kind === "x") {
    return (
      <a href={link.url} target="_blank" rel="noopener noreferrer" className={`${card} p-4`}>
        {link.description && <p className="whitespace-pre-line mb-2">{link.description}</p>}
        <span className={muted}>{link.source} on X ↗</span>
      </a>
    );
  }

  return (
    <a href={link.url} target="_blank" rel="noopener noreferrer" className={`${card} p-4`}>
      <span className="block text-lg">{link.title}</span>
      {link.description && <span className={`block mt-1 line-clamp-3 ${muted}`}>{link.description}</span>}
      <span className={`block mt-2 ${muted}`}>{link.source} ↗</span>
    </a>
  );
}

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
            <ul className="flex flex-col gap-12">
              {links.map((link) => (
                <li key={link.slug} id={link.slug} className="flex flex-col gap-3 scroll-mt-8">
                  {link.date && (
                    <a href={`#${link.slug}`} className={`${muted} hover:underline`}>
                      {format(parseISO(link.date), "MMMM d, yyyy")}
                    </a>
                  )}
                  <Preview link={link} />
                  {link.comment && (
                    <div className="prose dark:prose-invert max-w-none">
                      <div
                        className={markdownStyles["markdown"]}
                        dangerouslySetInnerHTML={{ __html: link.comment }}
                      />
                    </div>
                  )}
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
