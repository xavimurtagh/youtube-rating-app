import { useCallback, useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import EmailAsk from '../../../components/EmailAsk';
import Still from '../../../components/Still';
import SharePanel from '../../../components/SharePanel';
import SocialMeta from '../../../components/SocialMeta';
import { Consent, Loading } from '../../../components/Layout';
import { useSignIn } from '../../../components/Human';
import { useToast } from '../../../components/Toast';
import {
  BallotCategory,
  NominationCategory,
  PhaseLine,
  StandingNote,
  nomineeLink,
  ordinal,
  phaseLede,
} from '../../../components/Poll';
import { cleanVideoId } from '../../../utils/videoUtils';
import { POLLS, categoriesWord, pollConfig, pollDay, pollName } from '../../../lib/polls';
import { siteOrigin } from '../../../lib/site';
import { BRAND } from '../../../lib/brand';

export async function getStaticPaths() {
  return { paths: POLLS.map((p) => ({ params: { slug: p.slug } })), fallback: false };
}

export async function getStaticProps({ params }) {
  return { props: { slug: params.slug, origin: siteOrigin() } };
}

/** Before nominations open: the categories, set like a programme's contents. */
function Contents({ categories }) {
  return (
    <ol className="contents">
      {categories.map((c, i) => (
        <li key={c.slug} className="contents__item">
          <span className="ballot-cat__no">{ordinal(i)}</span>
          <span className="contents__title">{c.title}</span>
          <span className="contents__blurb">{c.blurb}</span>
        </li>
      ))}
    </ol>
  );
}

/** The closing line on a story card. */
function closesLine(poll) {
  if (poll.phase === 'nominations') return `Nominations close ${pollDay(poll.votingAt, { lastDay: true })}`;
  if (poll.phase === 'voting') return `Voting closes ${pollDay(poll.closesAt, { lastDay: true })}`;
  if (poll.phase === 'upcoming') return `Nominations open ${pollDay(poll.opensAt)}`;
  return `Results from ${pollDay(poll.publishedAt)}`;
}

/**
 * Arriving from a shared link (?nominate=<id>, perhaps with &category=): the
 * video, where it stands, and one tap to nominate or second it. Signed out,
 * it offers sign-in and brings you straight back here.
 */
function Incoming({ id, categorySlug, categories, act, onClose, busy, signedIn, poll }) {
  const signIn = useSignIn();
  const [video, setVideo] = useState(null);
  useEffect(() => {
    fetch('/api/video-details', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ videoIds: [id] }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => setVideo((b && b.videos && b.videos[0]) || null))
      .catch(() => {});
  }, [id]);

  const suggested = categories.find((c) => c.slug === categorySlug) || null;
  const entryIn = (c) => [...c.mine, ...c.entries].find((e) => e.videoId === id) || null;
  const already = suggested && suggested.mine.some((e) => e.videoId === id);
  const standing = suggested && entryIn(suggested);
  const title = (video && video.found !== false && video.title) || standing?.title || 'This video';
  const go = (c) => act('nominate', c, id).then((ok) => ok && onClose(c));

  return (
    <section className="incoming" aria-label="Nominate this video">
      <Still id={id} title={title} />
      <div className="stack">
        <h2 className="h1">{title}</h2>
        {suggested && !standing && (
          <p className="incoming__line">
            Your nomination for <em>{suggested.title}</em> in {pollName(BRAND.name)}, the best of YouTube in {poll.year}.
          </p>
        )}
        {suggested && standing && !already && (
          <p className="incoming__line">
            Someone nominated this for <em>{suggested.title}</em> in {pollName(BRAND.name)}, the best of YouTube in {poll.year}.{' '}
            {standing.status === 'needs'
              ? standing.needs === 1
                ? 'One more nomination puts it on the ballot.'
                : 'Two nominations put it on the ballot.'
              : 'It’s on the ballot; seconding it helps keep it there.'}
          </p>
        )}
        {already ? (
          <p className="prose">You’ve nominated it in {suggested.title}. Thank you.</p>
        ) : !signedIn ? (
          <div className="poll-cta">
            <button type="button" className="btn" onClick={() => signIn()}>
              {standing ? 'Continue with Google to second it' : 'Continue with Google to nominate it'}
            </button>
            <Consent />
          </div>
        ) : suggested ? (
          <>
            <div>
              <button type="button" className="btn" disabled={busy} onClick={() => go(suggested)}>
                {standing ? `Second it in ${suggested.title}` : `Nominate it in ${suggested.title}`}
              </button>
            </div>
            <p className="setting__desc">Or nominate it somewhere else:</p>
            <div className="chips">
              {categories
                .filter((c) => c.slug !== suggested.slug)
                .map((c) => (
                  <button key={c.slug} type="button" className="chip" disabled={busy} onClick={() => go(c)}>
                    {c.title}
                  </button>
                ))}
            </div>
          </>
        ) : (
          <>
            <p className="incoming__line">Which category is it for?</p>
            <div className="chips">
              {categories.map((c) => (
                <button key={c.slug} type="button" className="chip" disabled={busy} onClick={() => go(c)}>
                  {c.title}
                </button>
              ))}
            </div>
          </>
        )}
        <button type="button" className="textbtn" onClick={() => onClose(null)}>
          {already ? 'Close' : 'Not now'}
        </button>
      </div>
    </section>
  );
}

function Rules({ poll }) {
  const year = poll.year;
  return (
    <section className="poll-rules">
      <h2 className="h3">How the poll works</h2>
      <ol className="steps">
        <li>
          <p>
            Nominate up to three videos in each category. Anything two people nominate reaches the ballot, in the
            category most people chose for it.
          </p>
        </li>
        <li>
          <p>Anything published on YouTube in {year} can be nominated. Shorts have to be under ten minutes.</p>
        </li>
        <li>
          <p>
            Votes are ratings from one to ten, and anyone with an account can take part from their first visit.
            Votes from accounts made in the last week of voting are kept but not counted.
          </p>
        </li>
        <li>
          <p>
            Nominees are ranked by a weighted average, so a few perfect scores can’t beat many great ones. Scores stay
            sealed until {pollDay(poll.publishedAt)}.
          </p>
        </li>
      </ol>
    </section>
  );
}

export default function PollPage({ slug, origin: builtOrigin }) {
  const router = useRouter();
  const { status } = useSession();
  const toast = useToast();
  const config = pollConfig(slug);
  const [view, setView] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(null); // 'poll' or '<category>:<videoId>'
  const [nominatedIn, setNominatedIn] = useState(null); // The category last nominated in, on this visit.
  const [origin, setOrigin] = useState(builtOrigin || '');
  const signedIn = status === 'authenticated';
  const incomingId = cleanVideoId(router.query.nominate);
  const highlight = cleanVideoId(router.query.v);

  useEffect(() => setOrigin(window.location.origin), []);

  const load = useCallback(() => {
    fetch(`/api/polls/${slug}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('The poll didn’t load. Try again in a moment.'))))
      .then((v) => {
        setView(v);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [slug]);

  useEffect(() => {
    if (status !== 'loading') load();
  }, [status, load]);

  // A shared ballot link (?v=<id>): bring that nominee into view.
  useEffect(() => {
    if (!view || !highlight) return;
    const el = document.getElementById(`nominee-${highlight}`);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [view, highlight]);

  const act = useCallback(
    async (kind, category, value) => {
      setBusy(true);
      try {
        const moderating = kind === 'remove' || kind === 'restore' || kind === 'clear-flag';
        const res = await fetch(`/api/polls/${slug}/${moderating ? 'moderate' : 'nominate'}`, {
          method: kind === 'withdraw' ? 'DELETE' : kind === 'reorder' ? 'PATCH' : 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            moderating
              ? { entryId: value.entryId, action: kind }
              : kind === 'reorder'
                ? { category: category.slug, order: value }
                : { category: category.slug, video: value }
          ),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || 'That didn’t work. Try again.');
        setView(body);
        if (kind === 'nominate') {
          toast(`Nominated in ${category.title}.`);
          setNominatedIn(category.slug);
        } else if (kind === 'withdraw') toast('Nomination withdrawn.');
        else if (kind === 'reorder') toast('Order saved.');
        else toast('Done.');
        return true;
      } catch (e) {
        toast(e.message, { tone: 'error' });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [slug, toast]
  );

  const closeIncoming = (category) => {
    router.replace(`/polls/${slug}`, undefined, { shallow: true });
    if (category) setTimeout(() => document.getElementById(category.slug)?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const name = pollName(BRAND.name);
  const poll = view?.poll;

  const cardBase = useMemo(
    () =>
      poll && {
        year: poll.year,
        slug,
        host: origin.replace(/^https?:\/\//, ''),
        pollName: name,
        phase: poll.phase,
        closes: closesLine(poll),
      },
    [poll, slug, origin, name]
  );

  const mineForCard = useMemo(
    () =>
      (view?.categories || [])
        .filter((c) => c.mine.length)
        // Your favourite in each category (first in your own order), and how many others.
        .map((c) => ({ category: c.title, favourite: c.mine[0].title, others: c.mine.length - 1 })),
    [view]
  );

  const pollShareKind = mineForCard.length ? 'mine' : 'poll';

  const renderShare = (entry, category) => (
    <SharePanel
      heading={entry.title}
      note={
        poll.phase === 'nominations'
          ? 'For the creator and their fans: anyone who opens the link can second it in one tap.'
          : 'Anyone who opens the link lands on it in the ballot.'
      }
      url={nomineeLink(origin, poll, category, entry.videoId)}
      shareText={
        poll.phase === 'nominations'
          ? `“${entry.title}” is nominated for ${category.title} in ${name}. Second it:`
          : `“${entry.title}” is on the ballot for ${category.title} in ${name}. Rate it:`
      }
      card={{ ...cardBase, kind: 'nominee', nominee: { title: entry.title, channel: entry.channel, category: category.title } }}
      fileName={`${slug}-nominee-${entry.videoId}.png`}
      onClose={() => setSharing(null)}
    />
  );

  const onShare = (entry, category) => setSharing(`${category.slug}:${entry.videoId}`);

  const head = (
    <>
      <Head>
        <title>{`${name} ${config.year} — ${BRAND.name}`}</title>
        <meta
          name="description"
          content={`${config.title}, chosen by members. Nominations until ${pollDay(config.votingAt, { lastDay: true })}; voting until ${pollDay(config.closesAt, { lastDay: true })}.`}
        />
      </Head>
      <SocialMeta
        title={`${name}: ${config.title.toLowerCase()}`}
        description={`${categoriesWord(config)}, chosen by members. Nominate the videos you loved this year, then rate the nominees.`}
        url={builtOrigin ? `${builtOrigin}/polls/${slug}` : null}
        image={builtOrigin ? `${builtOrigin}/api/og/poll?slug=${slug}` : `/api/og/poll?slug=${slug}`}
        alt={`${name}: ${config.title}`}
      />
    </>
  );

  if (error && !view) {
    return (
      <>
        {head}
        <div className="page">
          <p className="lede" style={{ paddingTop: 'var(--s-9)' }}>
            {error}
          </p>
        </div>
      </>
    );
  }
  if (!poll) return <>{head}<Loading /></>;

  const phase = poll.phase;
  const nominating = phase === 'nominations';
  // The offer of an email sits by what they've nominated: just now, or before.
  const theirs = view.categories.filter((c) => c.mine.length > 0);
  const askIn = signedIn && nominating ? (theirs.find((c) => c.slug === nominatedIn) || theirs[0])?.slug : null;

  return (
    <>
      {head}
      <div className="page">
        {/* Arrived from a shared link: the video first, then the poll. */}
        {nominating && incomingId && (
          <Incoming
            id={incomingId}
            categorySlug={typeof router.query.category === 'string' ? router.query.category : null}
            categories={view.categories}
            act={act}
            onClose={closeIncoming}
            busy={busy}
            signedIn={signedIn}
            poll={poll}
          />
        )}

        <header className="poll-hero">
          <span className="poll-hero__year" aria-hidden="true">
            ’{String(poll.year).slice(2)}
          </span>
          <p className="dateline">{name} · Members’ choice</p>
          <h1 className="display">
            The best of YouTube in <em>{poll.year}</em>
          </h1>
          <p className="lede">{phaseLede(poll)}</p>
          <PhaseLine poll={poll} />
          <StandingNote poll={poll} standing={view.standing} signedIn={signedIn} />
          <div className="poll-hero__actions">
            {phase === 'results' && (
              <Link href={`/polls/${slug}/results`} className="btn">
                See the results
              </Link>
            )}
            <button type="button" className="arrow-link" onClick={() => setSharing(sharing === 'poll' ? null : 'poll')} aria-expanded={sharing === 'poll'}>
              {pollShareKind === 'mine' ? 'Share your nominations' : 'Share the poll'} <span aria-hidden="true">↓</span>
            </button>
            {(phase === 'upcoming' || phase === 'nominations' || phase === 'voting') && (
              <a className="arrow-link" href={`/api/polls/${slug}/calendar`}>
                Put the dates in your calendar <span aria-hidden="true">↓</span>
              </a>
            )}
            {view.admin && phase === 'counting' && (
              <Link href={`/polls/${slug}/results`} className="arrow-link">
                Preview the results (admins only) <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        </header>

        {sharing === 'poll' && (
          <SharePanel
            heading={pollShareKind === 'mine' ? 'Your nominations, as a card' : `${name} ${poll.year}`}
            note={
              pollShareKind === 'mine'
                ? 'Post it to your story: friends who open the link can nominate theirs.'
                : 'A card for your story, and the link for everywhere else.'
            }
            url={`${origin}/polls/${slug}`}
            shareText={
              pollShareKind === 'mine'
                ? `My nominations for ${name}: the best of YouTube in ${poll.year}. What are yours?`
                : `${name}: the best of YouTube in ${poll.year}, chosen by members.`
            }
            card={{ ...cardBase, kind: pollShareKind, items: mineForCard }}
            fileName={`${slug}-${pollShareKind === 'mine' ? 'my-nominations' : 'poll'}.png`}
            onClose={() => setSharing(null)}
          />
        )}

        {phase === 'upcoming' && <Contents categories={view.categories} />}

        {nominating &&
          view.categories.map((c, i) => (
            <NominationCategory
              key={c.slug}
              poll={poll}
              category={c}
              index={i}
              signedIn={signedIn}
              open={open === c.slug}
              onToggle={() => setOpen(open === c.slug ? null : c.slug)}
              ask={
                askIn === c.slug && (
                  <EmailAsk kind="poll" done="Done.">
                    Shall we email you if someone else nominates yours, and when voting opens?
                  </EmailAsk>
                )
              }
              act={act}
              busy={busy}
              admin={view.admin}
              sharing={sharing}
              onShare={onShare}
              renderShare={renderShare}
            />
          ))}

        {(phase === 'voting' || phase === 'counting' || phase === 'results') && (
          <>
            {phase === 'voting' && (
              <p className="poll-aside">
                Watch first, then rate. Only rate what you’ve seen: a rating here is the same as anywhere else. Tap
                Save on any nominee to keep it for later.
              </p>
            )}
            {view.categories.map((c, i) => (
              <BallotCategory
                key={c.slug}
                poll={poll}
                category={c}
                index={i}
                signedIn={signedIn}
                admin={view.admin}
                act={act}
                highlight={highlight}
                sharing={sharing}
                onShare={onShare}
                renderShare={renderShare}
              />
            ))}
            {signedIn && phase === 'voting' && (
              <EmailAsk kind="poll" done="Done.">
                Want the results by email on {pollDay(poll.publishedAt)}?
              </EmailAsk>
            )}
          </>
        )}

        <Rules poll={poll} />
      </div>
    </>
  );
}
