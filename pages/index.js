import Head from 'next/head';
import { getServerSession } from 'next-auth/next';
import { useSession } from 'next-auth/react';
import Landing from '../components/Landing';
import SocialMeta from '../components/SocialMeta';
import Today from '../components/Today';
import { Loading } from '../components/Layout';
import { lookFrom } from '../lib/room';
import { siteOrigin } from '../lib/site';
import { starterVideos } from '../lib/starterStore';
import { authOptions } from './api/auth/[...nextauth]';

export default function Home({ origin, starters }) {
  const { status } = useSession();
  return (
    <>
      {origin && (
        <>
          <Head>
            <link rel="canonical" href={`${origin}/`} />
          </Head>
          <SocialMeta url={`${origin}/`} image={`${origin}/preview.jpg`} alt="A room at sunset: a cat asleep by a laptop, and favourite videos on the wall as record sleeves" />
        </>
      )}
      {status === 'loading' ? <Loading /> : status === 'authenticated' ? <Today /> : <Landing starters={starters || []} />}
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
  // Visitors meet the room; members see the plain page until they choose, or
  // have rated something in the room before signing in.
  if ('session' in props) props.look = lookFrom(req.headers.cookie) || (props.session ? 'plain' : 'room');
  if (!props.session) {
    // The shelf on the front page. A slow database never holds the page up:
    // the browser asks for the shelf itself if it isn't here.
    const late = new Promise((resolve) => setTimeout(() => resolve([]), 1200));
    props.starters = await Promise.race([starterVideos(), late]).catch((error) => {
      console.error('Home shelf error:', error?.message || error);
      return [];
    });
  }
  return { props };
}
