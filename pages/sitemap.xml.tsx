import { GetServerSideProps } from "next";
import { getAllPosts, getAllTils } from "../lib/postsApi";
import { getAllLinks } from "../lib/linksApi";
import { SITE_URL } from "../lib/constants";

function generateSiteMap(posts: { path: string; date: string }[]) {
  return `<?xml version="1.0" encoding="UTF-8"?>
   <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
     <!-- Homepage -->
     <url>
       <loc>${SITE_URL}</loc>
       <changefreq>daily</changefreq>
       <priority>1.0</priority>
     </url>
     <!-- Posts listing page -->
     <url>
       <loc>${SITE_URL}/posts</loc>
       <changefreq>daily</changefreq>
       <priority>0.8</priority>
     </url>
     <!-- TIL listing page -->
     <url>
       <loc>${SITE_URL}/til</loc>
       <changefreq>daily</changefreq>
       <priority>0.8</priority>
     </url>
     <!-- Links page -->
     <url>
       <loc>${SITE_URL}/links</loc>
       <changefreq>daily</changefreq>
       <priority>0.6</priority>
     </url>
     <!-- Individual posts, TILs and links -->
     ${posts
       .map(({ path, date }) => {
         return `
       <url>
         <loc>${SITE_URL}${path}</loc>
         <lastmod>${new Date(date).toISOString()}</lastmod>
         <changefreq>monthly</changefreq>
         <priority>0.7</priority>
       </url>
     `;
       })
       .join("")}
   </urlset>
 `;
}

function SiteMap() {
  // getServerSideProps will handle the response
  return null;
}

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const [posts, tils, links] = await Promise.all([getAllPosts(), getAllTils(), getAllLinks()]);

  const sitemap = generateSiteMap([
    ...posts.map((post) => ({ path: `/posts/${post.slug}`, date: post.date })),
    ...tils.map((til) => ({ path: `/til/${til.slug}`, date: til.date })),
    // Only links with commentary have a page of their own worth indexing.
    ...links.filter((l) => l.comment).map((l) => ({ path: l.href, date: l.date })),
  ]);

  res.setHeader("Content-Type", "text/xml");
  res.write(sitemap);
  res.end();

  return {
    props: {},
  };
};

export default SiteMap;
