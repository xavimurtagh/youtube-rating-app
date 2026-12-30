import { useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import Room from './Room';
import { HomeLink, useLinked } from './Visit';
import { ROOM_SLEEVES, roomTitle } from '../lib/room';
import { isSent } from '../lib/roomKeep';
import { compare, packVisit, verdict } from '../lib/visit';

/**
 * A result someone sent back: the room it's about, with the match on the dock.
 * The browser the room was sent from knows it's theirs, so it says "you"; to
 * anyone else it's about two other people, and the way on is to have a go.
 */
export default function VisitResult({ visit }) {
  const { room, ratings, back, guest } = visit;
  const { status } = useSession();
  const invite = packVisit(visit);
  const [own] = useState(() => isSent(invite));
  const { videos, failed, title } = useLinked(ratings);

  const wall = useMemo(
    () => ratings.slice(0, ROOM_SLEEVES).filter((r) => videos?.has(r.id)).map((r) => ({ id: r.id, title: videos.get(r.id).title, score: r.score })),
    [ratings, videos]
  );
  const found = useMemo(() => {
    if (!videos) return null;
    const comparison = compare(ratings.filter((r) => videos.has(r.id)), new Map(back.map((r) => [r.id, r.score])));
    return comparison.match == null ? null : verdict(comparison, { owner: room.name, guest, seat: own ? 'owner' : null, title });
    // `title` only reads `videos`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos, ratings, back, room.name, guest, own]);

  const friend = guest || 'A friend';
  return (
    <Room
      visiting={room}
      copy={
        <>
          <h1>{own ? `${guest || 'Your friend'}’s been round.` : room.name ? roomTitle(room.name) : 'A friend’s room'}</h1>
          <p>{own ? `${guest ? 'They' : 'Whoever it was'} rated what you rated, and sent you this.` : `${friend} came round, and this is how alike they are.`}</p>
        </>
      }
      video={videos ? videos.get(wall[0]?.id) || null : null}
      wall={wall}
      onRate={() => {}}
      instead={
        <div className="room__ready">
          <div className="room__now" aria-live="polite">
            {found ? (
              <>
                <h2>{found.heading}</h2>
                {found.lines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </>
            ) : failed || videos ? (
              <>
                <h2>The videos didn’t load.</h2>
                <p>Try the link again in a moment.</p>
              </>
            ) : (
              <h2>One moment…</h2>
            )}
          </div>
          <div className="room__ready-actions">
            {own ? (
              <HomeLink member={status === 'authenticated'}>Back to my room</HomeLink>
            ) : (
              <>
                <a className="room-btn" href={`#${invite}`}>
                  Try it myself
                </a>
                <HomeLink member={status === 'authenticated'} className="room-link">
                  Make my own room
                </HomeLink>
              </>
            )}
          </div>
        </div>
      }
    />
  );
}
