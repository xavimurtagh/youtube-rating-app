import Document, { Html, Head, Main, NextScript } from 'next/document';
import { verificationCode } from '../lib/searchPages';

// From Search Console's "HTML tag" method. Set GOOGLE_SITE_VERIFICATION; the
// tag has to stay for as long as the site should stay verified.
const googleCode = verificationCode(process.env.GOOGLE_SITE_VERIFICATION);

class MyDocument extends Document {
  render() {
    return (
      <Html lang="en" suppressHydrationWarning>
        <Head>
          {googleCode && <meta name="google-site-verification" content={googleCode} />}
          <meta name="theme-color" content="#f3efe7" media="(prefers-color-scheme: light)" />
          <meta name="theme-color" content="#13120f" media="(prefers-color-scheme: dark)" />
          <link rel="icon" href="/favicon.ico" sizes="any" />
          <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
          <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
          <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
          <link rel="manifest" href="/site.webmanifest" />
        </Head>
        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    );
  }
}

export default MyDocument;
