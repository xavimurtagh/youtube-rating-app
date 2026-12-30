import { useEffect, useRef, useState } from 'react';
import RatingStrip from './RatingStrip';
import RoomShelf from './RoomShelf';
import Shelf, { Progress } from './Shelf';
import { useSignIn } from './Human';
import { useLook } from '../contexts/LookContext';
import { spelled, withArticle } from '../lib/format';
import { UNLOCK } from '../lib/starters';
import { markUnseen, rateTrial, readTrialFromLink } from '../lib/trial';
import { Consent } from './Layout';
import PollNote from './PollNote';

/** Fewer than this and the shelf isn't stocked yet, so the browser asks for it. */
const STOCKED = 10;

/** What a visitor rates before signing in, which stays in this browser until they do. */
function useTrial() {
  const [trial, setTrial] = useState({ ratings: [], others: [], unseen: [] });
  useEffect(() => setTrial(readTrialFromLink()), []);
  return [trial, setTrial];
}

/** The real thing, before signing in. */
function TryIt({ videos, start }) {
  const [trial, setTrial] = useTrial();
  const [more, setMore] = useState(false);
  const count = trial.ratings.length;

  // On a phone the card is taller than what replaces it, so bring the news into view.
  const done = count >= UNLOCK && !more;
  const panel = useRef(null);
  useEffect(() => {
    if (done) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [done]);

  if (done) {
    const title = new Map(videos.map((v) => [v.id, v.title]));
    return (
      <aside className="example example--done" ref={panel} aria-label="What you’ve rated">
        <div className="shelf__body">
          <h2 className="h2">Your picks are ready.</h2>
          <ol className="tally">
            {trial.ratings.slice(-UNLOCK).map((r) => (
              <li key={r.videoId}>
                <span>{title.get(r.videoId) || 'A video you rated'}</span>
                <span className="shelf__score">{r.score}</span>
              </li>
            ))}
          </ol>
          <p>Sign in to see them. Your {spelled(count)} ratings come with you.</p>
          <div className="welcome__actions">
            <button type="button" className="btn" onClick={start}>
              See my picks
            </button>
            <button type="button" className="textbtn" onClick={() => setMore(true)}>
              Keep rating
            </button>
          </div>
          <Consent />
        </div>
      </aside>
    );
  }

  return (
    <aside className="example" aria-label="Rate a video you’ve seen">
      <Shelf
        videos={videos}
        ratings={trial.ratings}
        unseen={trial.unseen}
        onRate={(v, score) => setTimeout(() => setTrial((t) => rateTrial(t, v.id, score)), count + 1 === UNLOCK ? 600 : 0)}
        onUnseen={(v) => setTrial((t) => markUnseen(t, v.id))}
        onUndo={(v, score) => setTrial((t) => (score ? rateTrial(t, v.id, null) : markUnseen(t, v.id, false)))}
      >
        <Progress
          count={count}
          ready={
            <button type="button" className="arrow-link" onClick={() => setMore(false)}>
              See my picks <span aria-hidden="true">→</span>
            </button>
          }
        />
      </Shelf>
    </aside>
  );
}

/** If the shelf can't be read: one example, set in type. */
function Example({ start }) {
  const [demo, setDemo] = useState(null);
  return (
    <aside className="example" aria-label="An example pick">
      <div className="example__card" aria-hidden="true">
        <span className="example__card-title">The Egg</span>
      </div>
      <div className="example__body">
        <span className="meta">An example pick</span>
        <p className="example__title">The Egg — A Short Story</p>
        <p className="entry__by">Kurzgesagt – In a Nutshell</p>
        <p className="entry__why">Sam, your 82% taste match, gave it a 9.</p>
        <div className="example__rate">
          <p className="h3" aria-live="polite">
            {demo ? `You gave it ${withArticle(demo)}.` : 'How was it?'}
          </p>
          <RatingStrip value={demo} onChange={setDemo} size="md" label="Try rating this example" />
          {demo ? (
            <button type="button" className="textbtn example__next" onClick={start}>
              That’s all it takes. Find yours <span aria-hidden="true">→</span>
            </button>
          ) : (
            <p className="note">Go on, tap one.</p>
          )}
        </div>
      </div>
    </aside>
  );
}

const PROMISES = 'No endless feed. No autoplay. A reason for every pick.';

/**
 * The front page as a room: the same shelf, with what they rate going up on the
 * wall. Once they've rated in it, it's their look, so it's still there after
 * signing in (`keep`).
 */
function RoomLanding({ videos, failed, start, keep }) {
  const [trial, setTrial] = useTrial();
  const [more, setMore] = useState(false);
  const count = trial.ratings.length;
  const left = UNLOCK - count;
  const done = left <= 0 && !more;

  // Ratings carried over from an app's own browser count as theirs too.
  const started = count > 0;
  useEffect(() => {
    if (started) keep();
    // Once they've started; `keep` is a new function each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  return (
    <>
      <RoomShelf
        videos={videos}
        failed={failed}
        ratings={trial.ratings}
        unseen={trial.unseen}
        onRate={(v, score) => setTrial((t) => rateTrial(t, v.id, score))}
        onUnseen={(v) => setTrial((t) => markUnseen(t, v.id))}
        onUndo={(v, score) => setTrial((t) => (score ? rateTrial(t, v.id, null) : markUnseen(t, v.id, false)))}
        copy={
          <>
            <h1>Ready for your next favourite video?</h1>
            <p>
              {left === UNLOCK
                ? `Rate ${spelled(UNLOCK)} you’ve seen, and your picks begin.`
                : left > 0
                  ? `${spelled(left, { capital: true })} to go, and your picks begin.`
                  : 'Your wall’s up, and your picks are ready.'}
            </p>
          </>
        }
        join={
          !done && (
            <>
              <button type="button" className="room-btn" onClick={start}>
                Continue with Google
              </button>
              <Consent />
            </>
          )
        }
        instead={
          done && (
            <div className="room__ready">
              <div className="room__now" aria-live="polite">
                <h2>Your picks are ready.</h2>
                <p>Sign in to see them. Your {spelled(count)} ratings and your room come with you.</p>
              </div>
              <div className="room__ready-actions">
                <button type="button" className="room-btn" onClick={start}>
                  See my picks
                </button>
                <button type="button" className="room-link" onClick={() => setMore(true)}>
                  Keep rating
                </button>
              </div>
              <Consent />
            </div>
          )
        }
      />
      <div className="page">
        <PollNote room />
        <section className="room-after">
          <p className="lede">
            See what your friends are loving, and get picks that come with a reason, like “Sam, your 82% taste match, gave
            it a 9.”
          </p>
        </section>
        <p className="promises">{PROMISES}</p>
      </div>
    </>
  );
}

export default function Landing({ starters = [] }) {
  const signIn = useSignIn();
  const start = () => signIn();
  const { look, setLook } = useLook();
  const [videos, setVideos] = useState(starters);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (starters.length >= STOCKED) return;
    fetch('/api/starters')
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => (b && b.videos && b.videos.length >= STOCKED ? setVideos(b.videos) : setFailed(true)))
      .catch(() => setFailed(true));
  }, [starters]);

  if (look === 'room') return <RoomLanding videos={videos} failed={failed} start={start} keep={() => setLook('room')} />;

  return (
    <div className="page">
      <section className="welcome">
        <div className="welcome__copy">
          <h1 className="display">
            Ready for your next <em>favourite</em> video?
          </h1>
          <p className="lede">
            See what your friends are loving, and get picks that come with a reason, like “Sam, your 82% taste match,
            gave it a 9.”
          </p>
          <div className="welcome__actions">
            <button type="button" className="btn" onClick={start}>
              Continue with Google
            </button>
          </div>
          <Consent />
        </div>

        {videos.length >= STOCKED ? <TryIt videos={videos} start={start} /> : <Example start={start} />}
      </section>

      <PollNote />

      <p className="promises">{PROMISES}</p>
    </div>
  );
}
