import { format, parseISO } from "date-fns";
import Link from "next/link";
import Layout from "../../components/layout";
import Post from "../../interfaces/post";
import { getAllTils } from "../../lib/postsApi";
import { SITE_URL } from "../../lib/constants";

type Props = {
  tils: Post[];
};

export default function TilIndex({ tils }: Props) {
  return (
    <Layout
      meta={{
        title: "Today I Learned",
        description: "Short notes on small things Aamir Jawaid learned along the way.",
        canonicalUrl: `${SITE_URL}/til`,
      }}
      isIndexPage
    >
      <section className="md:mx-48 flex flex-col gap-12 py-8">
        <div>
          <p className="mb-12">
            <em>
              Today I learned: small things I picked up along the way, written down before I forget
              them.
            </em>
          </p>
          {tils.length === 0 ? (
            <p className="text-stone-500 dark:text-stone-400">Nothing here yet.</p>
          ) : (
            <ul className="flex flex-col gap-6">
              {tils.map((til) => (
                <li key={til.slug} className="flex flex-col">
                  <Link
                    href={`/til/${til.slug}`}
                    className="text-lg text-stone-900 dark:text-stone-100 hover:text-stone-600 dark:hover:text-stone-400 transition-colors"
                  >
                    {til.title}
                  </Link>
                  <span className="text-sm text-stone-500 dark:text-stone-400">
                    {format(parseISO(til.date), "MMMM d, yyyy")}
                    {til.labels.length > 0 && (
                      <span className="ml-2">{til.labels.map((t) => `#${t}`).join(" ")}</span>
                    )}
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
  const tils = await getAllTils();
  return { props: { tils } };
};
