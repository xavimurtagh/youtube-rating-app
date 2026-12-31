import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Still from './Still';
import { cleanVideoId } from '../utils/videoUtils';
import { currentPoll, phaseOf, pollDay, pollName } from '../lib/polls';
import { BRAND } from '../lib/brand';

/** What the poll is up to, once there's nothing to write in: a line and a way in. */
const ELSEWHERE = {
  upcoming: (poll) => ({ line: `What were your favourites of ${poll.year}?`, note: `Nominations open on ${pollDay(poll.opensAt)}.`, action: 'See the categories' }),
  voting: (poll) => ({ line: `Which was the best of ${poll.year}?`, note: `Rate the nominees you’ve seen, until ${pollDay(poll.closesAt, { lastDay: true })}.`, action: 'Go to the ballot' }),
  counting: (poll) => ({ line: 'The votes are in.', note: `The results are out on ${pollDay(poll.publishedAt)}.`, action: 'See the ballot' }),
  results: (poll) => ({ line: `The best of ${poll.year}, as members rated it.`, note: 'The results are in.', action: 'See the results' }),
};

/**
 * The poll, on the front page and Today. While nominations are open it's a
 * sentence to finish: "My favourite video essay of 2026 was…", with the
 * category to change and a frame that fills with the video you paste. It takes
 * you to the poll page to confirm, signed in or not. `room` is the paper slip
 * under the room; without it, the plain look.
 */
export default function PollNote({ room = false }) {
  const router = useRouter();
  const input = useRef(null);
  const [now, setNow] = useState(null);
  const [slug, setSlug] = useState(null);
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(false);

  // After loading, as the page itself may have been built on another day.
  useEffect(() => setNow(Date.now()), []);
  const poll = now && currentPoll(new Date(now));
  if (!poll) return null;

  const phase = phaseOf(poll, new Date(now));
  const className = `slip${room ? ' slip--room' : ''}`;
  const name = `${pollName(BRAND.name)} ${poll.year}`;
  const page = `/polls/${poll.slug}`;

  if (phase !== 'nominations') {
    const { line, note, action } = ELSEWHERE[phase](poll);
    return (
      <section className={className} aria-label={name}>
        <div className="slip__paper">
          <div className="slip__ask">
            <h2 className="slip__line">{line}</h2>
            <p className="slip__blurb">{note}</p>
            <div>
              <Link href={phase === 'results' ? `${page}/results` : page} className={room ? 'room-btn' : 'btn'}>
                {action}
              </Link>
            </div>
          </div>
          <span className="slip__year" aria-hidden="true">
            ’{String(poll.year).slice(2)}
          </span>
        </div>
      </section>
    );
  }

  // A different category to start on each day, so the quiet ones get a turn.
  const category = poll.categories.find((c) => c.slug === slug) || poll.categories[Math.floor(now / 864e5) % poll.categories.length];
  const said = category.said || category.title.toLowerCase();
  const id = cleanVideoId(value);

  const submit = (e) => {
    e.preventDefault();
    if (id) router.push(`${page}?nominate=${id}&category=${category.slug}`);
    else {
      setWrong(true);
      input.current?.focus();
    }
  };

  return (
    <section className={className} aria-label={name}>
      <div className="slip__paper">
        <form className="slip__ask" onSubmit={submit}>
          <h2 className="slip__line">
            My favourite{' '}
            <span className="slip__pick">
              <span aria-hidden="true">{said}</span>
              <select aria-label="Category" value={category.slug} onChange={(e) => setSlug(e.target.value)}>
                {poll.categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>
            </span>{' '}
            of {poll.year} was…
          </h2>
          <p className="slip__blurb">{category.blurb}</p>
          <div className="slip__field">
            <input
              ref={input}
              className="field"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setWrong(false);
              }}
              placeholder="Paste its YouTube link"
              aria-label="The video’s YouTube link"
              aria-invalid={wrong || undefined}
              aria-describedby="slip-foot"
              autoComplete="off"
              inputMode="url"
            />
            <button type="submit" className={room ? 'room-btn' : 'btn'}>
              Nominate it
            </button>
          </div>
          <p className="slip__foot" id="slip-foot" role={wrong ? 'alert' : undefined}>
            {wrong ? (
              'That needs to be a link to a YouTube video.'
            ) : (
              <>
                Until {pollDay(poll.votingAt, { lastDay: true })}.{' '}
                <Link href={page} className="link">
                  See what’s nominated
                </Link>
              </>
            )}
          </p>
        </form>
        <div className="slip__frame" data-full={!!id || undefined}>
          {id ? (
            <Still id={id} title="" />
          ) : (
            <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => input.current?.focus()}>
              ’{String(poll.year).slice(2)}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
