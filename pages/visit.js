import { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import SocialMeta from '../components/SocialMeta';
import Visit from '../components/Visit';
import VisitResult from '../components/VisitResult';
import { BRAND } from '../lib/brand';
import { siteOrigin } from '../lib/site';
import { unpackVisit } from '../lib/visit';

/**
 * A friend's room, or the result of someone going round to one. Which room is in the part of the link after the #, so the
 * page itself is the same for everyone and we never see whose it is; the link
 * preview can't know either, so it's about the question rather than the person.
 */
export default function VisitPage({ origin }) {
  const router = useRouter();
  const [hash, setHash] = useState(null);
  const visit = useVisit(hash);

  useEffect(() => {
    const read = () => setHash(window.location.hash);
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  // Some apps cut the end off links: the front page is the next best thing.
  const lost = hash !== null && !visit;
  useEffect(() => {
    if (lost) router.replace('/?utm_source=friend');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lost]);

  return (
    <>
      <Head>
        <title>{`A friend’s room · ${BRAND.name}`}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <SocialMeta
        title="Come and see my room"
        description="Rate the videos you’ve seen, and find out how similar our taste is."
        url={origin ? `${origin}/visit` : null}
        image={origin ? `${origin}/preview-visit.jpg` : null}
        alt="A room at sunset with a cat, a laptop asking “How similar is our taste?”, and five record sleeves on the wall"
      />
      {visit && visit.back ? (
        <VisitResult key={hash} visit={visit} />
      ) : visit ? (
        <Visit key={hash} visit={visit} hash={hash} />
      ) : (
        <section className="room" aria-busy="true">
          <div className="room__stage" />
          <div className="room__side">
            <div className="room__copy">
              <h1>Come in.</h1>
            </div>
          </div>
          <div className="room__dock" />
        </section>
      )}
    </>
  );
}

/** Read once for each link, so the room isn't rebuilt by every render. */
function useVisit(hash) {
  const [kept, setKept] = useState({ hash: null, visit: null });
  if (kept.hash !== hash) {
    const next = { hash, visit: hash ? unpackVisit(hash) : null };
    setKept(next);
    return next.visit;
  }
  return kept.visit;
}

export async function getStaticProps() {
  return { props: { origin: siteOrigin(), look: 'room', fixedLook: true } };
}
