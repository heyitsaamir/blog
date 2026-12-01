import ArticlePage from "../../components/article-page";
import type PostType from "../../interfaces/post";
import { getAllTils, getTilBySlug } from "../../lib/postsApi";
import markdownToHtml from "../../lib/markdownToHtml";

type Props = {
  til: PostType;
};

export default function Til({ til }: Props) {
  return <ArticlePage post={til} basePath="/til" backLink={{ href: "/til", label: "← today I learned" }} />;
}

type Params = {
  params: {
    slug: string;
  };
};

export async function getStaticProps({ params }: Params) {
  const til = await getTilBySlug(params.slug);
  if (!til) {
    return { notFound: true };
  }
  const content = await markdownToHtml(til.content || "");
  return { props: { til: { ...til, content } } };
}

export async function getStaticPaths() {
  const tils = await getAllTils();
  return {
    paths: tils.map((til) => ({ params: { slug: til.slug } })),
    fallback: false,
  };
}
