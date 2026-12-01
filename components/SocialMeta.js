import Head from 'next/head';

/**
 * Link-preview tags for a page (Open Graph and Twitter's card). Keyed, so they
 * replace the site-wide defaults set in _app.
 */
export default function SocialMeta({ title, description, url, image, alt }) {
  return (
    <Head>
      {title && <meta property="og:title" content={title} key="og:title" />}
      {description && <meta property="og:description" content={description} key="og:description" />}
      {url && <meta property="og:url" content={url} key="og:url" />}
      <meta property="og:type" content="website" key="og:type" />
      {image && <meta property="og:image" content={image} key="og:image" />}
      {image && <meta property="og:image:width" content="1200" key="og:image:width" />}
      {image && <meta property="og:image:height" content="630" key="og:image:height" />}
      {image && alt && <meta property="og:image:alt" content={alt} key="og:image:alt" />}
      <meta name="twitter:card" content={image ? 'summary_large_image' : 'summary'} key="twitter:card" />
    </Head>
  );
}
