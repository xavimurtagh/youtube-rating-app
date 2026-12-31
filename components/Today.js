import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLibrary } from '../contexts/LibraryContext';
import { useLook } from '../contexts/LookContext';
import { useToast } from './Toast';
import FollowHost from './FollowHost';
import { FeatureEntry, CardEntry, RowEntry, FriendEntry } from './Entry';
import EmailAsk from './EmailAsk';
import PollNote from './PollNote';
import { FiveNudge, HomeScreenTip, SinceLastVisit, YearNote } from './Return';
import RatingStrip from './RatingStrip';
import Room from './Room';
import RoomShelf from './RoomShelf';
import SaveButton from './SaveButton';
import Shelf, { Progress } from './Shelf';
import Still from './Still';
import { dateline, describeReason, plural, spelled, withArticle } from '../lib/format';
import { localDay } from '../lib/picks';
import { sleeves } from '../lib/room';
import { UNLOCK } from '../lib/starters';
import { markUnseen, readTrial } from '../lib/trial';
import { rememberProgramme, rememberVideos } from '../lib/videoCache';

/** Below this many ratings, Today still offers the shelf: more in common means better matches. */
const SETTLED = 20;
const LOVED = 8;

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 18) return 'Good afternoon';
  return 'Good evening';
}

function LegacyBanner() {
  const lib = useLibrary();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const n = lib.legacyCount;

  const add = async () => {
    setBusy(true);
    const result = await lib.migrateLegacy();
    setBusy(false);
    toast(`Added ${result.saved} of ${plural(result.total, 'rating')} to your account.`);
  };

  return (
    <div className="banner">
      <span>
        We found {plural(n, 'rating')} saved only in this browser. Add {n === 1 ? 'it' : 'them'} to your account?
      </span>
      <span className="banner__actions">
        <button type="button" className="btn btn--small" onClick={add} disabled={busy}>
          {busy ? 'Adding…' : 'Add them'}
        </button>
        <button type="button" className="textbtn" onClick={lib.dismissLegacy}>
          Not now
        </button>
      </span>
    </div>
  );
}

/** For new members: rate what you've already watched, one tap each. */
function QuickRate({ items, total, onRate, onSkip }) {
  return (
    <section className="section">
      <div className="section__head">
        <h2 className="h2">Rate a few you’ve seen</h2>
        {total > items.length && (
          <Link href="/diary?tab=history" className="arrow-link">
            All {total} <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      <div className="rows">
        {items.map((v) => (
          <div key={v.id} className="row row--compact">
            <Link href={`/watch/${v.id}`} aria-label={v.title}>
              <Still id={v.id} title={v.title} size="sm" />
            </Link>
            <div className="row__body">
              <Link href={`/watch/${v.id}`} className="row__title">
                {v.title}
              </Link>
              <span className="row__sub">
                {v.channel}
                {v.watchCount > 1 && <span className="muted"> · watched {v.watchCount} times</span>}
              </span>
            </div>
            <div className="row__end">
              <RatingStrip value={null} onChange={(score) => onRate(v, score)} size="sm" label={`Rate ${v.title}`} once />
              <button type="button" className="textbtn" onClick={() => onSkip(v)}>
                Skip
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function StartHere({ title }) {
  return (
    <section className="section">
      {title && (
        <div className="section__head">
          <h2 className="h2">{title}</h2>
        </div>
      )}
      <div className="doors doors--three">
        <Link href="/five" className="door">
          <span className="door__title">Choose your five</span>
          <span className="prose">The videos you’d make anyone watch. Rate them, and your picks begin.</span>
        </Link>
        <Link href="/diary?tab=import" className="door">
          <span className="door__title">Import your watch history</span>
          <span className="prose">From Google Takeout. It stays in your browser.</span>
        </Link>
        <Link href="/search" className="door">
          <span className="door__title">Find a video you’ve seen</span>
          <span className="prose">Search for it, or paste a YouTube link.</span>
        </Link>
      </div>
    </section>
  );
}

function Friends({ items }) {
  return (
    <section className="section">
      <div className="section__head">
        <h2 className="h2">Friends are loving</h2>
        {items.length > 0 && (
          <Link href="/people" className="arrow-link">
            People <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      {items.length > 0 ? (
        <div className="bill bill--four">
          {items.map((item) => (
            <FriendEntry key={item.video.id} item={item} />
          ))}
        </div>
      ) : (
        <p className="prose">
          When people you follow give something an {LOVED} or higher, it shows up here.{' '}
          <Link className="link" href="/search?type=people">
            Find people to follow
          </Link>
          .
        </p>
      )}
    </section>
  );
}

function Picks({ title, recs, ...actions }) {
  if (recs.length === 0) return null;
  return (
    <section className="section">
      <div className="section__head">
        <h2 className="h2">{title}</h2>
      </div>
      <div className="bill bill--four">
        {recs.map((rec) => (
          <CardEntry key={rec.video.id} rec={rec} {...actions} />
        ))}
      </div>
    </section>
  );
}

/** How long a score shows on the dock before the next pick comes up. */
const BEAT = 1500;

/** Today's picks on the laptop, one at a time, with your favourites on the wall. */
function RoomPicks({ hello, lede, recs, loading, onRate, onAnswer }) {
  const lib = useLibrary();
  const [turn, setTurn] = useState(0);
  const [held, setHeld] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const rated = useMemo(
    () =>
      lib.ratedList
        .filter((r) => r.video.title)
        .map((r) => ({ id: r.video.id, title: r.video.title, score: r.score }))
        .reverse(),
    [lib.ratedList]
  );
  const wall = useMemo(() => sleeves(rated), [rated]);
  const waiting = recs.filter((r) => lib.ratingOf(r.video.id) == null);
  const rec = held ? held.rec : waiting[turn % Math.max(1, waiting.length)];
  const video = rec ? rec.video : null;

  const rate = (score) => {
    if (held || !rec) return;
    setHeld({ rec, score });
    onRate(video, score);
    timer.current = setTimeout(() => setHeld(null), BEAT);
  };

  return (
    <Room
      copy={
        <>
          <h1>{hello}</h1>
          {lede}
        </>
      }
      join={<FollowHost inRoom />}
      video={video}
      why={rec && describeReason(rec)}
      wall={wall}
      rated={rated}
      justRated={held && video.id}
      score={held && held.score}
      status={
        held ? (
          <>
            <h2>You gave it {withArticle(held.score)}.</h2>
            <p>{wall.some((s) => s.id === video.id) ? 'Straight on to the wall.' : 'Kept in your diary.'}</p>
          </>
        ) : video ? null : loading ? (
          <h2>One moment…</h2>
        ) : (
          <>
            <h2>That’s today.</h2>
            <p>New picks tomorrow.</p>
          </>
        )
      }
      onRate={rate}
      actions={
        video &&
        !held && (
          <>
            {waiting.length > 1 && (
              <button type="button" onClick={() => setTurn((turn + 1) % waiting.length)}>
                Next pick
              </button>
            )}
            <button type="button" onClick={() => onAnswer(video, 'no')}>
              Not for me
            </button>
            <SaveButton video={video} source="card" />
          </>
        )
      }
    />
  );
}

export default function Today() {
  const lib = useLibrary();
  const { look } = useLook();
  const toast = useToast();
  const [today, setToday] = useState('');
  const [hello, setHello] = useState('Hello');
  const [programme, setProgramme] = useState({ state: 'loading', recs: [] });
  const [community, setCommunity] = useState([]);
  const [activity, setActivity] = useState(null);
  const [showMore, setShowMore] = useState(false);
  const [day, setDay] = useState(null);
  const [gone, setGone] = useState([]);
  const [shelf, setShelf] = useState(null);
  const [trial, setTrial] = useState({ ratings: [], unseen: [] });
  const [revealed, setRevealed] = useState(false);

  const unlocked = lib.ratedCount >= UNLOCK;
  const firstName = ((lib.me && lib.me.name) || '').trim().split(/\s+/)[0];

  useEffect(() => {
    const turn = () => {
      if (document.visibilityState === 'hidden') return;
      setDay(localDay());
      setToday(dateline());
      setHello(greeting());
    };
    turn();
    // Left open overnight, it's a new day when they come back to it.
    document.addEventListener('visibilitychange', turn);
    return () => document.removeEventListener('visibilitychange', turn);
  }, []);

  useEffect(() => {
    if (!lib.synced || !day) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/recommendations?day=${day}`, { credentials: 'include' });
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.status === 400) setProgramme({ state: 'locked', recs: [] });
        else if (!res.ok) setProgramme({ state: 'error', recs: [] });
        else if (body.personalizationDisabled) setProgramme({ state: 'off', recs: [] });
        else {
          const recs = (body.recommendations || []).slice(0, 12);
          rememberVideos(recs.map((r) => ({ ...r.video, why: describeReason(r) })));
          setProgramme({ state: 'ready', recs });
        }
      } catch {
        if (!cancelled) setProgramme({ state: 'error', recs: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
    // Not when the fifth rating lands: the page stays put, mid-shelf, until they ask to see their picks.
  }, [lib.synced, day, revealed]);

  // The shelf of well-known videos, for people with only a few ratings.
  const offerShelf = lib.synced && lib.ratedCount < SETTLED;
  useEffect(() => {
    if (!offerShelf) return;
    setTrial(readTrial());
    fetch('/api/starters')
      .then((r) => (r.ok ? r.json() : { videos: [] }))
      .then((b) => setShelf(b.videos || []))
      .catch(() => setShelf([]));
  }, [offerShelf]);

  const recs = useMemo(() => programme.recs.filter((r) => !gone.includes(r.video.id)), [programme.recs, gone]);

  useEffect(() => {
    if (programme.state === 'ready') rememberProgramme(recs.map((r) => r.video.id));
  }, [programme.state, recs]);

  useEffect(() => {
    if (!lib.synced) return;
    fetch('/api/community', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { picks: [] }))
      .then((b) => setCommunity(b.picks || []))
      .catch(() => {});
    fetch('/api/feed', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : []))
      .then((a) => setActivity(Array.isArray(a) ? a : []))
      .catch(() => setActivity([]));
  }, [lib.synced]);

  const history = useMemo(
    () =>
      [...lib.history]
        .sort((a, b) => (b.watchCount || 1) - (a.watchCount || 1) || String(b.watchedAt).localeCompare(String(a.watchedAt)))
        .slice(0, 5),
    [lib.history]
  );

  const communityRecs = useMemo(
    () =>
      community.filter((p) => !gone.includes(p.video.id)).slice(0, 4).map((p) => ({
        video: p.video,
        avgRating: p.avgRating,
        recommenderCount: p.ratingCount,
        source: 'popular',
        because: { kind: 'community' },
      })),
    [community, gone]
  );

  const shelfRatings = useMemo(() => lib.ratedList.map((r) => ({ videoId: r.video.id, score: r.score })), [lib.ratedList]);

  // The latest things friends rated highly, newest first, skipping anything
  // you've rated or that's already among today's picks.
  const friends = useMemo(() => {
    const seen = new Set(programme.recs.map((r) => r.video.id));
    const out = [];
    for (const a of activity || []) {
      const data = a.data && typeof a.data === 'object' ? a.data : {};
      const score = Number(data.score);
      if (a.type !== 'rating' || !(score >= LOVED) || seen.has(a.videoId) || lib.ratingOf(a.videoId)) continue;
      seen.add(a.videoId);
      out.push({
        video: { id: a.videoId, title: data.title || 'Untitled video', channel: data.channel || '' },
        name: (a.user && a.user.name) || 'Someone',
        avatar: a.user && a.user.avatar,
        score,
      });
      if (out.length === 4) break;
    }
    return out;
  }, [activity, lib, programme.recs]);

  const rate = async (video, score) => {
    try {
      await lib.rate(video, score);
      if (!lib.ratingOf(video.id) && lib.ratedCount + 1 === UNLOCK) toast(`Rated ${score}. Your picks are ready.`);
      else toast(`Saved. You gave it ${withArticle(score)}.`);
    } catch (e) {
      toast(e.message, { tone: 'error' });
    }
  };

  /** The shelf and the room say what happened themselves, so only a failure needs a message. */
  const rateFromShelf = (video, score) => lib.rate(video, score).catch((e) => toast(e.message, { tone: 'error' }));

  const undoFromShelf = (video, score) => {
    if (score == null) setTrial((t) => markUnseen(t, video.id, false));
    else lib.unrate(video.id).catch((e) => toast(e.message, { tone: 'error' }));
  };

  const reveal = () => {
    setProgramme({ state: 'loading', recs: [] });
    setRevealed(true);
    window.scrollTo(0, 0);
  };

  const skip = (video) => {
    lib.ignore(video.id);
    toast('Skipped.', { action: { label: 'Undo', onClick: () => lib.ignore(video.id, false) } });
  };

  const sendAnswer = async (method, body) => {
    const res = await fetch('/api/picks', {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Couldn’t save that. Try again in a moment.');
  };
  const bringBack = (id) => setGone((g) => g.filter((x) => x !== id));

  /** Take a suggestion away for good: "seen" or "no" (not for me). */
  const answer = async (video, why) => {
    setGone((g) => [...g, video.id]);
    try {
      await sendAnswer('POST', { videoId: video.id, answer: why });
      toast(why === 'seen' ? 'Skipped. We won’t suggest it again.' : 'Noted. We won’t suggest it again.', {
        action: {
          label: 'Undo',
          onClick: () => {
            bringBack(video.id);
            sendAnswer('DELETE', { videoId: video.id }).catch((e) => toast(e.message, { tone: 'error' }));
          },
        },
      });
    } catch (e) {
      bringBack(video.id);
      toast(e.message, { tone: 'error' });
    }
  };
  const actions = { onRate: rate, onAnswer: answer };

  const { state } = programme;
  const waiting = !lib.synced || state === 'loading';
  const [feature, ...rest] = recs;
  const also = rest.slice(0, 4);
  const more = rest.slice(4);
  const hi = revealed ? 'Your first picks.' : `${hello}${firstName ? `, ${firstName}` : ''}.`;
  const shelfProps = {
    videos: shelf,
    ratings: shelfRatings,
    unseen: trial.unseen,
    onRate: rateFromShelf,
    onUnseen: (v) => setTrial((t) => markUnseen(t, v.id)),
    onUndo: undoFromShelf,
  };
  const shelfOf = (extra) => (
    <Shelf {...shelfProps} wide>
      {extra}
    </Shelf>
  );

  if (state === 'locked' && !waiting) {
    const stocked = !!shelf && shelf.length > 0;
    const progress = (
      <Progress
        count={lib.ratedCount}
        ready={
          <button type="button" className="btn" onClick={reveal}>
            See my picks
          </button>
        }
      />
    );
    const welcome = firstName ? `Welcome, ${firstName}.` : 'Welcome.';

    if (look === 'room')
      return (
        <>
          <RoomShelf
            {...shelfProps}
            videos={shelf || []}
            failed={!!shelf && !stocked}
            copy={
              <>
                <h1>{welcome}</h1>
                <p>{unlocked ? 'Your picks are ready.' : `Rate ${spelled(UNLOCK)} videos you’ve already seen, and your picks begin.`}</p>
              </>
            }
            join={
              unlocked ? (
                <button type="button" className="room-btn" onClick={reveal}>
                  See my picks
                </button>
              ) : (
                <FollowHost inRoom />
              )
            }
          />
          <div className="page">
            {lib.legacyCount > 0 && <LegacyBanner />}
            {history.length > 0 && <QuickRate items={history} total={lib.history.length} onRate={rate} onSkip={skip} />}
            {history.length === 0 && <StartHere title="Or bring your own" />}
            <PollNote room />
            {friends.length > 0 && <Friends items={friends} />}
          </div>
        </>
      );

    return (
      <div className="page">
        {lib.legacyCount > 0 && <LegacyBanner />}
        <FollowHost />
        <header className="page-head">
          <p className="dateline">{today || ' '}</p>
          <h1 className="h1">{welcome}</h1>
          <p className="lede">
            {unlocked
              ? 'Your picks are ready. Rate more if you like: they get better with every one.'
              : `Rate ${spelled(UNLOCK)} videos you’ve already seen, and your picks begin.`}
          </p>
          {(history.length > 0 || !stocked) && progress}
        </header>

        {history.length > 0 && <QuickRate items={history} total={lib.history.length} onRate={rate} onSkip={skip} />}
        {stocked && <section className={history.length > 0 ? 'section' : 'section section--first'}>{shelfOf(history.length > 0 ? null : progress)}</section>}
        {history.length === 0 && shelf && <StartHere title={stocked ? 'Or bring your own' : null} />}

        <PollNote />
        {friends.length > 0 && <Friends items={friends} />}
      </div>
    );
  }

  let lede = null;
  if (waiting) lede = <p className="lede note">Choosing today’s picks…</p>;
  else if (state === 'off')
    lede = (
      <p className="lede">
        Personal picks are off. You can turn them back on in{' '}
        <Link className="link" href="/settings">
          Settings
        </Link>
        .
      </p>
    );
  else if (state === 'error') lede = <p className="lede">We couldn’t load today’s picks. Try again in a moment.</p>;
  else if (recs.length === 0) lede = <p className="lede">Nothing new for you today. Here’s what people are loving.</p>;
  else {
    const n = Math.min(recs.length, 5);
    lede = <p className="lede">{n === 1 ? 'One pick for today.' : `${spelled(n, { capital: true })} picks for today.`}</p>;
  }

  const fallback = !waiting && (state !== 'ready' || recs.length === 0);
  const unrated = lib.history.length;
  const inRoom = look === 'room';

  return (
    <>
    {inRoom && (
      <RoomPicks
        hello={hi}
        lede={lede}
        recs={waiting ? [] : fallback ? communityRecs : recs.slice(0, 5)}
        loading={waiting}
        onRate={rateFromShelf}
        onAnswer={answer}
      />
    )}
    <div className="page">
      {lib.legacyCount > 0 && <LegacyBanner />}
      {!inRoom && <FollowHost />}

      {inRoom ? (
        <SinceLastVisit activity={activity} />
      ) : (
        <header className="page-head">
          <p className="dateline">{today || ' '}</p>
          <h1 className="h1">{hi}</h1>
          {lede}
          <SinceLastVisit activity={activity} />
        </header>
      )}

      {feature && !inRoom && <FeatureEntry key={feature.video.id} rec={feature} {...actions} />}
      <Picks title="Also for you" recs={also} {...actions} />

      {more.length > 0 && (
        <div className="more">
          {showMore ? (
            <div className="rows">
              {more.map((rec) => (
                <RowEntry key={rec.video.id} rec={rec} {...actions} />
              ))}
            </div>
          ) : (
            <button type="button" className="arrow-link" onClick={() => setShowMore(true)}>
              {more.length === 1 ? 'One more pick' : `${spelled(more.length, { capital: true })} more picks`}{' '}
              <span aria-hidden="true">↓</span>
            </button>
          )}
        </div>
      )}

      {fallback && <Picks title="Popular here" recs={communityRecs} {...actions} />}

      {!waiting && state === 'ready' && shelf && shelf.length > 0 && (
        <section className="section">
          <div className="section__head">
            <h2 className="h2">Rate a few more</h2>
          </div>
          {shelfOf(null)}
        </section>
      )}

      <YearNote rated={lib.ratedCount} />
      <PollNote room={inRoom} />

      {activity && <Friends items={friends} />}

      {!waiting && (
        <div className="doors today-doors">
          <FiveNudge />
          <HomeScreenTip ratedCount={lib.ratedCount} />
        </div>
      )}

      {!waiting && (
        <footer className="today-end">
          {unlocked && unrated > 0 && (
            <p>
              You’ve watched {plural(unrated, 'video')} you haven’t rated.{' '}
              <Link className="link" href="/diary?tab=history">
                Rate {unrated === 1 ? 'it' : 'them'}
              </Link>
              .
            </p>
          )}
          {recs.length > 0 && (
            <p className="note">
              That’s today. New picks tomorrow.{' '}
              <Link className="link" href="/how-it-works">
                How these are chosen
              </Link>
              .
            </p>
          )}
          {recs.length > 0 && (
            <EmailAsk kind="picks" done="Done. The first comes on Friday.">
              Want three of these by email, every Friday?
            </EmailAsk>
          )}
        </footer>
      )}
    </div>
    </>
  );
}
