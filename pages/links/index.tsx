import { format, parseISO } from "date-fns";
import Layout from "../../components/layout";
import markdownStyles from "../../components/markdown-styles.module.css";
import { getAllLinks, type LinkEntry, type XPost } from "../../lib/linksApi";
import { SITE_URL } from "../../lib/constants";

type Props = {
  links: LinkEntry[];
};

const muted = "text-sm text-stone-500 dark:text-stone-400";
const card =
  "block rounded-lg border border-stone-200 dark:border-stone-700 hover:border-stone-400 dark:hover:border-stone-500 transition-colors";

/** An X post drawn from X's public data: no X script runs on the page. */
function XCard({ link, post }: { link: LinkEntry; post: XPost }) {
  const media = post.media;
  return (
    <a href={link.url} target="_blank" rel="noopener noreferrer" className={`${card} p-4 flex flex-col gap-3`}>
      <span className="flex items-center gap-3">
        {post.avatar && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.avatar} alt="" width={40} height={40} loading="lazy" className="h-10 w-10 rounded-full" />
        )}
        <span className="flex flex-col leading-tight min-w-0">
          <span className="font-semibold text-stone-900 dark:text-stone-100 truncate">{post.name}</span>
          <span className={`${muted} truncate`}>
            @{post.handle}
            {post.postedAt && ` · ${format(parseISO(post.postedAt), "MMM d, yyyy")}`}
          </span>
        </span>
        <span aria-hidden className="ml-auto self-start text-lg font-semibold text-stone-400 dark:text-stone-500">
          𝕏
        </span>
      </span>
      {post.text && <p className="whitespace-pre-line">{post.text}</p>}
      {media.length > 0 && (
        <span className={`grid gap-1 overflow-hidden rounded-lg ${media.length > 1 ? "grid-cols-2" : ""}`}>
          {media.map((m) => (
            <span key={m.url} className="relative block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.url}
                alt=""
                loading="lazy"
                width={m.width}
                height={m.height}
                className={`w-full object-cover ${media.length > 1 ? "aspect-square" : "max-h-[32rem]"}`}
              />
              {m.video && (
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-white text-xl">▶</span>
                </span>
              )}
            </span>
          ))}
        </span>
      )}
      <span className={muted}>{post.truncated ? "Read the rest on X ↗" : "View on X ↗"}</span>
    </a>
  );
}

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

  if (link.kind === "x" && link.post) {
    return <XCard link={link} post={link.post} />;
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
                  {link.heading && (
                    <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">{link.heading}</h2>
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
