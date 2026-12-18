export const EXAMPLE_PATH = "blog-starter";
export const HOME_OG_IMAGE_URL =
  "https://og-image.vercel.app/Next.js%20Blog%20Starter%20Example.png?theme=light&md=1&fontSize=100px&images=https%3A%2F%2Fassets.vercel.com%2Fimage%2Fupload%2Ffront%2Fassets%2Fdesign%2Fnextjs-black-logo.svg";

// SEO Configuration
export const SITE_URL = "https://aamirj.com";
export const SITE_NAME = "Aamir J. Blog";
export const SITE_DESCRIPTION = "A blog about life, tech and other things. By Aamir Jawaid";
export const AUTHOR_NAME = "Aamir Jawaid";
export const TWITTER_HANDLE = "@heyitsaamir";

// Link-preview cards, generated before each build by scripts/generate-og-images.ts.
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const ogImageUrl = (pagePath: string) => `${SITE_URL}/og${pagePath}.jpg`;
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og/default.jpg`;
