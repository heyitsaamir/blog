import ArticlePage from "../../components/article-page";
import type PostType from "../../interfaces/post";
import { getAllPosts, getPostBySlug } from "../../lib/postsApi";
import markdownToHtml from "../../lib/markdownToHtml";

type Props = {
  post: PostType;
};

export default function Post({ post }: Props) {
  return <ArticlePage post={post} basePath="/posts" />;
}

type Params = {
  params: {
    slug: string;
  };
};

export async function getStaticProps({ params }: Params) {
  const post = await getPostBySlug(params.slug);
  if (!post) {
    return { notFound: true };
  }
  const content = await markdownToHtml(post.content || "");
  return { props: { post: { ...post, content } } };
}

export async function getStaticPaths() {
  const posts = await getAllPosts();
  return {
    paths: posts.map((post) => ({ params: { slug: post.slug } })),
    fallback: false,
  };
}
