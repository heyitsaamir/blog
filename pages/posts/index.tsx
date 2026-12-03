import { format, parseISO } from "date-fns";
import Link from "next/link";
import Layout from "../../components/layout";
import Post from "../../interfaces/post";
import { getAllPosts } from "../../lib/postsApi";
import { SITE_URL } from "../../lib/constants";

type Props = {
  posts: Post[];
};

export default function PostsIndex({ posts }: Props) {
  return (
    <Layout
      meta={{
        title: "Posts",
        description: "Every post by Aamir Jawaid about life, tech, and other things.",
        canonicalUrl: `${SITE_URL}/posts`,
      }}
      isIndexPage
    >
      <section className="md:mx-48 flex flex-col gap-12 py-8">
        <ul className="flex flex-col gap-6">
          {posts.map((post) => (
            <li key={post.slug} className="flex flex-col">
              <Link
                href={`/posts/${post.slug}`}
                className="text-lg text-stone-900 dark:text-stone-100 hover:text-stone-600 dark:hover:text-stone-400 transition-colors"
              >
                {post.title}
              </Link>
              <span className="text-sm text-stone-500 dark:text-stone-400">
                {format(parseISO(post.date), "MMMM d, yyyy")}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </Layout>
  );
}

export const getStaticProps = async () => {
  const posts = await getAllPosts();
  return { props: { posts } };
};
