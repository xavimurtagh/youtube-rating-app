import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import Room from './Room';
import { useToast } from './Toast';
import { useLibrary } from '../contexts/LibraryContext';
import { ROOM_SLEEVES, roomTitle, sleeveTitle } from '../lib/room';
import { isSent, writeLook } from '../lib/roomKeep';
import { isStarter } from '../lib/starters';
import { markUnseen, rateTrial, readTrial } from '../lib/trial';
import { VISIT_ENOUGH, VISIT_LEAST, askOrder, compare } from '../lib/visit';
import { spelled, withArticle } from '../lib/format';

/** Long enough to read both scores. */
const BEAT = 2100;
const EMPTY = { ratings: [], others: [], unseen: [] };

const listed = (rows) => new Map(rows.map((r) => [r.videoId, r.score]));

/** What to say about one pair of scores, when there's something to say. */
function aside(mine, theirs) {
  const gap = Math.abs(mine - theirs);
  if (gap === 0) return 'Exactly the same.';
  if (gap === 1) return 'Near enough.';
  if (gap >= 5) return 'You two should talk.';
  return null;
}

/**
 * Someone else's room, from the link they sent. Their videos come up one at a
 * time; you rate the ones you've seen, and only then see what they gave it. Three
 * in common is enough for a match, and five brings it up. Works without an
 * account: ratings are kept like the front page's, and join yours on signing in.
 */
export default function Visit({ visit, hash }) {
  const { room, ratings } = visit;
  const lib = useLibrary();
  const toast = useToast();
  const { status } = useSession();
  const member = status === 'authenticated';
  // Their own link: a rehearsal, so nothing counts and nothing is kept.
  const [own] = useState(() => isSent(hash));
  const [trial, setTrial] = useState(() => (own ? EMPTY : readTrial()));
  const [here, setHere] = useState([]); // Rated on this visit.
  const [passed, setPassed] = useState([]); // Not seen, said on this visit.
  const [videos, setVideos] = useState(null);
  const [failed, setFailed] = useState(false);
  const [held, setHeld] = useState(null);
  const [more, setMore] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Titles aren't in the link: they come from our own copies.
  useEffect(() => {
    let gone = false;
    fetch('/api/video-details', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoIds: ratings.map((r) => r.id) }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((b) => {
        const found = b.videos.filter((v) => v.title);
        if (gone) return;
        if (found.length < VISIT_LEAST) setFailed(true);
        else setVideos(new Map(found.map((v) => [v.id, v])));
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [ratings]);

  const theirs = useMemo(() => ratings.filter((r) => videos?.has(r.id)), [ratings, videos]);
  const mine = useMemo(() => {
    const all = new Map([...listed(trial.ratings), ...listed(trial.others), ...listed(here)]);
    if (member && !own) {
      for (const r of ratings) {
        const saved = lib.ratingOf(r.id);
        if (saved != null) all.set(r.id, saved);
      }
    }
    return all;
  }, [trial, here, member, own, lib, ratings]);

  const wall = useMemo(
    () =>
      ratings
        .slice(0, ROOM_SLEEVES)
        .filter((r) => videos?.has(r.id))
        // Their score stays off the sleeve until you've given yours.
        .map((r) => ({ id: r.id, title: videos.get(r.id).title, score: mine.has(r.id) ? r.score : null })),
    [ratings, videos, mine]
  );

  const left = askOrder(theirs).filter((id) => !mine.has(id) && !passed.includes(id) && !trial.unseen.includes(id));
  const video = held ? held.video : videos?.get(left[0]) || null;
  const { shared, match, same, apart } = compare(theirs, mine);
  const result = !held && videos && (left.length === 0 || (shared >= VISIT_ENOUGH && !more));

  // The keys leave with the last video, and would take the keyboard's place with them.
  const heading = useRef(null);
  const atEnd = !!result;
  useEffect(() => {
    if (atEnd && document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
  }, [atEnd]);

  const rate = (score) => {
    if (held || !video) return;
    setHeld({ video, score, theirs: ratings.find((r) => r.id === video.id).score });
    setHere((list) => [...list, { videoId: video.id, score }]);
    if (!own) {
      if (member) lib.rate(video, score).catch((e) => toast(e.message, { tone: 'error' }));
      else setTrial((t) => rateTrial(t, video.id, score));
    }
    timer.current = setTimeout(() => setHeld(null), BEAT);
  };
  const skip = () => {
    setPassed((list) => [...list, video.id]);
    if (!own && isStarter(video.id)) setTrial((t) => markUnseen(t, video.id));
  };

  const name = room.name;
  const they = name || 'They';
  // Without its own full stop or exclamation mark, as it goes inside our sentences.
  const title = (id) => sleeveTitle(videos.get(id).title, 60).replace(/[\s.!]+$/, '');
  const waiting = VISIT_LEAST - shared;

  const home = (label) => (
    <Link className="room-btn" href={member ? '/' : '/?utm_source=friend'} onClick={() => writeLook('room')}>
      {label}
    </Link>
  );

  let words = 'Rate what you’ve seen, and find out how similar your taste is.';
  if (own) words = 'This is what a friend sees. Try it: nothing you do here is kept.';
  else if (match != null) words = `You’ve both rated ${spelled(shared)}.`;
  else if (shared > 0) words = `${spelled(waiting, { capital: true })} more in common, and you’ll know how similar your taste is.`;

  return (
    <Room
      visiting={room}
      copy={
        <>
          <h1>{name ? roomTitle(name) : 'A friend’s room'}</h1>
          <p>{words}</p>
        </>
      }
      video={video}
      wall={wall}
      justRated={held && held.video.id}
      score={held && held.score}
      onRate={rate}
      status={
        held ? (
          <>
            <h2>
              You gave it {withArticle(held.score)}. {they} gave it {withArticle(held.theirs)}.
            </h2>
            <p>{aside(held.score, held.theirs)}</p>
          </>
        ) : failed ? (
          <>
            <h2>The videos didn’t load.</h2>
            <p>Try the link again in a moment.</p>
          </>
        ) : !videos ? (
          <h2>One moment…</h2>
        ) : null
      }
      actions={
        video &&
        !held && (
          <button type="button" onClick={skip}>
            Haven’t seen it
          </button>
        )
      }
      instead={
        result && (
          <div className="room__ready">
            <div className="room__now" aria-live="polite">
              {match != null ? (
                <>
                  <h2 ref={heading} tabIndex={-1}>
                    You and {name || 'your friend'}: {withArticle(match)}% taste match.
                  </h2>
                  {same && <p>{same.loved ? `You both loved ${title(same.id)}.` : `Neither of you could stand ${title(same.id)}.`}</p>}
                  {apart && (
                    <p>
                      Don’t bring up {title(apart.id)}: you gave it {withArticle(apart.mine)}, {name || 'they'} gave it {withArticle(apart.theirs)}.
                    </p>
                  )}
                  {!same && !apart && <p>Nothing to fall out over. The more you both rate, the surer it gets.</p>}
                </>
              ) : (
                <>
                  <h2 ref={heading} tabIndex={-1}>Not enough in common to say. Yet.</h2>
                  <p>Fill a wall of your own, then send yours back.</p>
                </>
              )}
            </div>
            <div className="room__ready-actions">
              {home('Make my own room')}
              {left.length > 0 && (
                <button type="button" className="room-link" onClick={() => setMore(true)}>
                  Keep going
                </button>
              )}
            </div>
          </div>
        )
      }
    />
  );
}
