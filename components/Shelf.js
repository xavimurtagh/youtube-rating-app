import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import RatingStrip, { Meter } from './RatingStrip';
import Still from './Still';
import { UNLOCK, shelfOrder } from '../lib/starters';
import { spelled, stillUrls, withArticle } from '../lib/format';

/** How long a score shows before the next video comes up. */
const BEAT = 550;

/** Five marks, and how many are left. Once they're full, `ready` takes over. */
export function Progress({ count, ready }) {
  const left = UNLOCK - count;
  return (
    <div className="progress" aria-live="polite">
      <Meter value={Math.min(count, UNLOCK)} of={UNLOCK} label={`${Math.min(count, UNLOCK)} of ${UNLOCK} ratings`} />
      {left > 0 ? (
        <span className="meta">
          {count === 0 ? `Rate ${spelled(UNLOCK)} and your picks begin` : left === 1 ? 'One to go' : `${spelled(left, { capital: true })} to go`}
        </span>
      ) : (
        ready
      )}
    </div>
  );
}

/**
 * Which starter is up, what was just rated, and Undo: shared by the shelf and
 * the room (see RoomShelf). `ratings` is [{ videoId, score }] and `unseen` a
 * list of ids; the parent keeps both. `box` goes on the element holding the scale.
 */
export function useShelf({ videos, ratings, unseen, onRate, onUnseen, onUndo, beat = BEAT }) {
  const byId = useMemo(() => new Map(videos.map((v) => [v.id, v])), [videos]);
  const order = useMemo(
    () =>
      shelfOrder(
        videos.map((v) => v.id),
        ratings.map((r) => r.videoId),
        unseen
      ),
    [videos, ratings, unseen]
  );
  const [held, setHeld] = useState(null); // The video just rated, for a beat.
  const [last, setLast] = useState(null); // What was just said, so it can be taken back.
  const [back, setBack] = useState(null); // One brought back by Undo.
  const timer = useRef(null);
  const box = useRef(null);
  const typing = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  const current = held ? held.video : byId.get(back && order.includes(back) ? back : order[0]);
  const upNext = order.find((id) => !current || id !== current.id);

  // The next still is fetched early, so it's there when its turn comes.
  useEffect(() => {
    if (upNext) new Image().src = stillUrls(upNext, 'md')[0];
  }, [upNext]);

  // Someone using the keyboard stays on the marks from one video to the next.
  const id = current && !held ? current.id : null;
  useEffect(() => {
    if (id && typing.current) box.current?.querySelector('[role="radio"]')?.focus();
  }, [id]);

  const rate = (score) => {
    if (held || !current) return;
    typing.current = !!document.activeElement?.matches?.(':focus-visible') && !!box.current?.contains(document.activeElement);
    setHeld({ video: current, score });
    setLast({ video: current, score });
    setBack(null);
    onRate(current, score);
    timer.current = setTimeout(() => setHeld(null), beat);
  };

  const skip = () => {
    if (held || !current) return;
    typing.current = false;
    setLast({ video: current, score: null });
    setBack(null);
    onUnseen(current);
  };

  const undo = () => {
    clearTimeout(timer.current);
    setHeld(null);
    setBack(last.video.id);
    onUndo(last.video, last.score);
    setLast(null);
  };

  return { current, held, last, rate, skip, undo, box };
}

/** Well-known videos, one at a time: a tap to rate one, a tap if you haven't seen it. */
export default function Shelf({ wide = false, children, ...shelf }) {
  const { current, held, last, rate, skip, undo, box } = useShelf(shelf);

  return (
    <div className={`shelf${wide ? ' shelf--wide' : ''}`} ref={box}>
      {current ? (
        <>
          <Link href={`/watch/${current.id}`} aria-label={`Watch ${current.title}`} tabIndex={-1}>
            <Still key={current.id} id={current.id} title={current.title} priority />
          </Link>
          <div className="shelf__body">
            <p className="meta">Seen this one?</p>
            <div className="shelf__name" aria-live="polite">
              <h3 className="shelf__title">{current.title}</h3>
              <p className="entry__by">{current.channel}</p>
            </div>
            <div className="shelf__rate">
              <RatingStrip key={current.id} value={held ? held.score : null} onChange={rate} size="lg" label={`Rate ${current.title}`} once />
              <button type="button" className="btn btn--ghost btn--small" onClick={skip}>
                Haven’t seen it
              </button>
            </div>
            {children}
            <p className="shelf__last note">
              {last ? (
                <>
                  <span>{last.score ? `You gave ${last.video.title} ${withArticle(last.score)}.` : `Not seen: ${last.video.title}.`}</span>{' '}
                  <button type="button" className="textbtn" onClick={undo}>
                    Undo
                  </button>
                </>
              ) : (
                <span>One is awful, ten is a favourite.</span>
              )}
            </p>
          </div>
        </>
      ) : (
        <div className="shelf__body">
          <h3 className="shelf__title">That’s the whole shelf.</h3>
          <p className="prose">
            <Link className="link" href="/search">
              Search for anything else you’ve seen
            </Link>
            .
          </p>
          {children}
        </div>
      )}
    </div>
  );
}
