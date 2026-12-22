import Head from 'next/head';
import { getServerSession } from 'next-auth/next';
import { useSession } from 'next-auth/react';
import Landing from '../components/Landing';
import Today from '../components/Today';
import { Loading } from '../components/Layout';
import { siteOrigin } from '../lib/site';
import { authOptions } from './api/auth/[...nextauth]';

export default function Home({ origin }) {
  const { status } = useSession();
  return (
    <>
      {origin && (
        <Head>
          <link rel="canonical" href={`${origin}/`} />
          <meta property="og:url" content={`${origin}/`} key="og:url" />
        </Head>
      )}
      {status === 'loading' ? <Loading /> : status === 'authenticated' ? <Today /> : <Landing />}
    </>
  );
}

/**
 * Who's here is worked out before the page is sent, so visitors and search
 * engines get the real front page in the HTML instead of a loading screen.
 * If that fails, the browser asks for the session itself, as other pages do.
 */
export async function getServerSideProps({ req, res }) {
  const props = { origin: siteOrigin(req) };
  try {
    const session = await getServerSession(req, res, authOptions);
    // Through JSON, because Next refuses undefined values (a missing photo, say).
    props.session = session ? JSON.parse(JSON.stringify(session)) : null;
  } catch (error) {
    console.error('Home session error:', error);
  }
  return { props };
}
