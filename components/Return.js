import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { plural } from '../lib/format';

/**
 * Small reasons to come back, on Today: what friends did while you were away,
 * your five if you haven't made it, and keeping the app on your home screen.
 * Each is quiet, says why it's there, and goes away once it's done.
 */

const VISIT_KEY = 'matinee:lastVisit';
const TIP_KEY = 'matinee:homeTip';
const AWAY_MS = 45 * 60 * 1000;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing: nothing is remembered, and nothing breaks.
  }
}

function names(list) {
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list[0]}, ${list[1]} and ${plural(list.length - 2, 'other')}`;
}

/** "Since Tuesday, Sam and Ines rated 6 videos." From the friends' activity Today already has. */
export function SinceLastVisit({ activity }) {
  const [since, setSince] = useState(null);

  useEffect(() => {
    const prev = Number(read(VISIT_KEY)) || 0;
    const now = Date.now();
    // Only a real time away counts; a reload a minute later isn't "since you were here".
    if (prev && now - prev > AWAY_MS) setSince(prev);
    if (!prev || now - prev > AWAY_MS) write(VISIT_KEY, String(now));
  }, []);

  const line = useMemo(() => {
    if (!since || !activity) return null;
    const fresh = activity.filter((a) => a.type === 'rating' && new Date(a.createdAt).getTime() > since);
    if (!fresh.length) return null;
    const who = [...new Set(fresh.map((a) => String((a.user && a.user.name) || '').split(/\s+/)[0]).filter(Boolean))];
    if (!who.length) return null;
    const when = new Date(since).toLocaleDateString('en-GB', { weekday: 'long' });
    const today = new Date().toLocaleDateString('en-GB', { weekday: 'long' });
    const prefix = when === today ? 'Since you were last here' : `Since ${when}`;
    return `${prefix}, ${names(who)} rated ${plural(fresh.length, 'video')}.`;
  }, [since, activity]);

  if (!line) return null;
  return (
    <p className="since">
      {line}{' '}
      <Link className="link" href="/people">
        See who
      </Link>
    </p>
  );
}

/** A nudge to make your five, until you have. */
export function FiveNudge() {
  const [empty, setEmpty] = useState(false);
  useEffect(() => {
    let gone = false;
    fetch('/api/five?user=me')
      .then((r) => (r.ok ? r.json() : null))
      .then((f) => !gone && f && setEmpty(f.videos.length === 0 && f.creators.length === 0))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, []);
  if (!empty) return null;
  return (
    <Link href="/five" className="door">
      <span className="door__title">Choose your five</span>
      <span className="prose">Five videos and five creators that say something about you, on a card you can draw on.</span>
    </Link>
  );
}

/** Keeping it on your home screen, for phones, once you've used it a little. */
export function HomeScreenTip({ ratedCount }) {
  const [platform, setPlatform] = useState(null);
  const [prompt, setPrompt] = useState(null);

  useEffect(() => {
    if (read(TIP_KEY) === 'no') return undefined;
    const standalone =
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    if (standalone) return undefined;
    const ua = window.navigator.userAgent || '';
    if (/iphone|ipad|ipod/i.test(ua)) setPlatform('ios');
    else if (/android/i.test(ua)) setPlatform('android');
    const onPrompt = (ev) => {
      ev.preventDefault();
      setPrompt(ev);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!platform || ratedCount < 3) return null;

  const dismiss = () => {
    write(TIP_KEY, 'no');
    setPlatform(null);
  };
  const install = async () => {
    try {
      prompt.prompt();
      await prompt.userChoice;
    } catch {
      // The browser said no; the tip stays for another day.
    }
    dismiss();
  };

  return (
    <div className="door door--tip">
      <span className="door__title">Keep it on your home screen</span>
      <span className="prose">
        {prompt
          ? 'One tap, and tomorrow’s picks are a tap away.'
          : platform === 'ios'
            ? 'In Safari, tap Share, then Add to Home Screen. Tomorrow’s picks are then a tap away.'
            : 'In your browser’s menu, choose Add to Home screen. Tomorrow’s picks are then a tap away.'}
      </span>
      <span className="door__actions">
        {prompt && (
          <button type="button" className="btn btn--small" onClick={install}>
            Add it
          </button>
        )}
        <button type="button" className="textbtn" onClick={dismiss}>
          Not now
        </button>
      </span>
    </div>
  );
}

/**
 * December and January: your year in ratings is ready. One line, in the
 * poll's style, for members with a few ratings to look back on.
 */
export function YearNote({ rated }) {
  const [year, setYear] = useState(null);
  useEffect(() => {
    const now = new Date();
    const m = now.getMonth();
    if (m === 11) setYear(now.getFullYear());
    else if (m === 0) setYear(now.getFullYear() - 1);
  }, []);
  if (!year || rated < 3) return null;
  return (
    <section className="section poll-line">
      <p className="dateline">Your {year}</p>
      <p className="poll-line__text">Your year in ratings is ready: your 10s, your hot take, and what kind of rater you were.</p>
      <Link href={`/year?y=${year}`} className="arrow-link">
        See your year <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
