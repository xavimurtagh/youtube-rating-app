import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import Still from '../../components/Still';
import SocialMeta from '../../components/SocialMeta';
import { Consent, Loading } from '../../components/Layout';
import { useSignIn } from '../../components/Human';
import { BRAND } from '../../lib/brand';
import { withArticle } from '../../lib/format';

/**
 * Someone's five, as a page: where a shared card leads. Real thumbnails here,
 * each linking to its video, and a way to make your own. Only public profiles
 * have one (the API checks).
 */
export default function FiveOf({ id, meta, origin }) {
  const { status } = useSession();
  const signIn = useSignIn();
  const [five, setFive] = useState(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let gone = false;
    fetch(`/api/five?user=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((f) => {
        if (gone) return;
        if (!f.videos.length && !f.creators.length) setMissing(true);
        else setFive(f);
      })
      .catch(() => !gone && setMissing(true));
    return () => {
      gone = true;
    };
  }, [id]);

  const head = (
    <>
      <Head>
        <title>{`${meta ? meta.title : 'A five'} — ${BRAND.name}`}</title>
        {meta && <meta name="description" content={meta.description} />}
      </Head>
      {meta && <SocialMeta title={meta.title} description={meta.description} url={origin ? `${origin}/five/${id}` : null} />}
    </>
  );

  if (missing) {
    return (
      <>
        {head}
        <div className="page">
          <div className="empty" style={{ paddingTop: 'var(--s-9)' }}>
            <h1 className="h1">This five isn’t here</h1>
            <p className="lede">The profile may be private, or the five not made yet.</p>
            <Link href="/five" className="btn">
              Make your own
            </Link>
          </div>
        </div>
      </>
    );
  }
  if (!five) {
    return (
      <>
        {head}
        <Loading />
      </>
    );
  }

  const first = String(five.owner.name || 'A member').split(/\s+/)[0];
  const makeYours = () => signIn({ callbackUrl: '/five?ref=card' });

  return (
    <>
      {head}
      <div className="page five-page">
        <header className="page-head">
          <h1 className="h1">
            {five.mine ? 'Your' : `${first}’s`} <em>five</em>
          </h1>
          <p className="lede">
            {five.videos.length > 0 ? 'Five videos' : 'Five creators'}
            {five.videos.length > 0 && five.creators.length > 0 ? ' and five creators' : ''} that say something about{' '}
            {five.mine ? (
              'you'
            ) : (
              <Link className="link" href={`/profile/${five.owner.id}`}>
                {first}
              </Link>
            )}
            .
          </p>
        </header>

        {five.videos.length > 0 && (
          <section className="section" aria-labelledby="their-videos">
            <h2 id="their-videos" className="h3">
              Videos
            </h2>
            <ol className="programme">
              {five.videos.map((v) => (
                <li key={v.videoId} className="programme__item">
                  <span className="programme__n" aria-hidden="true">
                    {v.position}
                  </span>
                  <Link href={`/watch/${v.videoId}`} className="programme__still" aria-label={v.title}>
                    <Still id={v.videoId} title={v.title} />
                  </Link>
                  <div className="programme__body">
                    <Link href={`/watch/${v.videoId}`} className="programme__title">
                      {v.title}
                    </Link>
                    <span className="meta">
                      {v.channel}
                      {v.score ? ` · ${five.mine ? 'you' : first} gave it ${withArticle(v.score)}` : ''}
                    </span>
                    {v.note && <p className="note">{v.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {five.creators.length > 0 && (
          <section className="section" aria-labelledby="their-creators">
            <h2 id="their-creators" className="h3">
              Creators
            </h2>
            <ol className="programme programme--names">
              {five.creators.map((c) => (
                <li key={c.videoId} className="programme__item">
                  <span className="programme__n" aria-hidden="true">
                    {c.position}
                  </span>
                  <div className="programme__body">
                    {c.channelId ? (
                      <a className="programme__title" href={`https://www.youtube.com/channel/${c.channelId}`} target="_blank" rel="noopener noreferrer">
                        {c.name}
                      </a>
                    ) : (
                      <span className="programme__title">{c.name}</span>
                    )}
                    {c.note && <p className="note">{c.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {!five.mine && (
          <section className="five-cta" aria-label={`About ${BRAND.name}`}>
            <p className="label">About {BRAND.name}</p>
            <p className="lede">
              A small, independent place to rate what you watch, see what your friends love, and get a few picks
              that each come with a reason.
            </p>
            {status === 'authenticated' ? (
              <Link href="/five" className="arrow-link">
                Your five <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <div className="poll-cta">
                <button type="button" className="btn btn--ghost" onClick={makeYours}>
                  Have a look around
                </button>
                <Consent />
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}

/** Only what a link preview needs, and only for a public profile. The page loads the rest. */
export async function getServerSideProps({ params, req, res }) {
  const { prisma } = await import('../../lib/prisma');
  const { siteOrigin } = await import('../../lib/site');
  const id = typeof params.id === 'string' ? params.id.slice(0, 64) : '';
  let meta = null;
  try {
    const owner = await prisma.user.findUnique({ where: { id }, select: { name: true, publicProfile: true } });
    if (owner && owner.publicProfile) {
      const first = owner.name.split(/\s+/)[0];
      meta = { title: `${first}’s five`, description: `Five videos and five creators, chosen by ${first} on ${BRAND.name}.` };
    }
  } catch (error) {
    console.error('five meta failed:', error);
  }
  res.setHeader('Cache-Control', 'private, no-store');
  return { props: { id, meta, origin: siteOrigin(req) } };
}
