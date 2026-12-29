import { useMemo } from 'react';
import Link from 'next/link';
import Room from './Room';
import { useShelf } from './Shelf';
import { UNLOCK } from '../lib/starters';
import { sleeves } from '../lib/room';
import { spelled, withArticle } from '../lib/format';

/** Long enough to see the sleeve go up. */
const BEAT = 1100;

/**
 * The starter shelf, in the room: well-known videos come up on the laptop, and
 * what you rate goes on the wall. Takes what `Shelf` takes, plus the words
 * beside the window and, once there are enough ratings, what the dock says
 * `instead` of asking for more. `failed` is for when the shelf can't be read.
 */
export default function RoomShelf({ copy, join, instead, failed = false, ...shelf }) {
  const { videos, ratings } = shelf;
  const { current, held, last, rate, skip, undo, box } = useShelf({ ...shelf, beat: BEAT });

  const rated = useMemo(() => {
    const titles = new Map(videos.map((v) => [v.id, v.title]));
    return ratings.filter((r) => titles.has(r.videoId)).map((r) => ({ id: r.videoId, title: titles.get(r.videoId), score: r.score }));
  }, [videos, ratings]);
  const wall = useMemo(() => sleeves(rated), [rated]);

  const left = UNLOCK - ratings.length;
  const up = held && wall.some((s) => s.id === held.video.id);
  const status = held ? (
    <>
      <h2>You gave it {withArticle(held.score)}.</h2>
      <p>
        {up ? 'Straight on to the wall.' : 'Kept with your ratings.'}
        {left > 0 && ` ${spelled(left, { capital: true })} to go.`}
      </p>
    </>
  ) : failed ? (
    <>
      <h2>The videos didn’t load.</h2>
      <p>Try again in a moment.</p>
    </>
  ) : videos.length === 0 ? (
    <h2>One moment…</h2>
  ) : !current ? (
    <>
      <h2>That’s the whole shelf.</h2>
      <p>
        <Link href="/search">Search for anything else you’ve seen</Link>
      </p>
    </>
  ) : null;

  return (
    <div ref={box}>
      <Room
        copy={copy}
        join={join}
        video={current}
        wall={wall}
        rated={rated}
        justRated={held ? held.video.id : null}
        score={held ? held.score : null}
        status={status}
        onRate={rate}
        instead={held ? null : instead}
        actions={
          <>
            {last && !held && (
              <button type="button" onClick={undo}>
                Undo
              </button>
            )}
            {current && (
              <button type="button" onClick={skip}>
                Haven’t seen it
              </button>
            )}
          </>
        }
      />
    </div>
  );
}
