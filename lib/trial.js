import { cleanOthers, cleanTrial, isStarter, packTrial, unpackTrial } from './starters';
import { packRoom, unpackRoom } from './room';
import { hasOwnRoom, readHost, readRoom, writeHost, writeRoom } from './roomKeep';
import { countRatings, thisVisitSource } from './stepCount';

/**
 * What a visitor does with the starter shelf before they have an account:
 * ratings, kept in this browser until they sign in (LibraryContext then saves
 * them), and the videos they haven't seen, so nobody is asked twice. `others`
 * are ratings of videos that aren't starters, made in a friend's room.
 */
const KEY = 'matinee_shelf';
const KEEP_DAYS = 7;
const EMPTY = { ratings: [], others: [], unseen: [] };

function write(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...next, at: Date.now() }));
  } catch {
    // Private browsing: it lasts as long as the page does.
  }
  return next;
}

export function readTrial() {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!kept) return EMPTY;
    // Ratings nobody came back for don't end up in someone else's account.
    const fresh = Date.now() - Number(kept.at) < KEEP_DAYS * 864e5;
    return {
      ratings: fresh ? cleanTrial(kept.ratings) : [],
      others: fresh ? cleanOthers(kept.others) : [],
      unseen: Array.isArray(kept.unseen) ? kept.unseen.filter(isStarter) : [],
    };
  } catch {
    return EMPTY;
  }
}

/** For the front page only, where they can be seen: ratings, and their room, carried over in the link (see AppBrowser). */
export function readTrialFromLink() {
  const trial = readTrial();
  const carried = unpackTrial(window.location.hash);
  const room = unpackRoom(window.location.hash);
  if (!/(^#|&)moved=1(&|$)/.test(window.location.hash) && carried.length === 0 && !room) return trial;
  const host = /(?:^#|&)host=([^&]*)/.exec(window.location.hash);
  if (host) writeHost(host[1]);
  if (room) writeRoom({ ...room, name: readRoom().name });
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  return write({ ...trial, ratings: cleanTrial([...carried, ...trial.ratings]) });
}

export function rateTrial(trial, videoId, score) {
  const shelf = isStarter(videoId) ? 'ratings' : 'others';
  const list = trial[shelf].filter((r) => r.videoId !== videoId);
  if (score != null) list.push({ videoId, score });
  const next = write({ ...trial, [shelf]: list });
  countRatings(next.ratings.length + next.others.length);
  return next;
}

export function markUnseen(trial, videoId, on = true) {
  const unseen = trial.unseen.filter((id) => id !== videoId);
  if (on) unseen.push(videoId);
  return write({ ...trial, unseen });
}

export function clearTrialRatings() {
  write({ ...readTrial(), ratings: [], others: [] });
}

/** The pages someone can rate on before they have an account. */
export const canTryHere = () => ['/', '/visit'].includes(window.location.pathname);

/** This page's address, with the ratings and the room made so far in the part that's never sent to a server. */
export function linkWithTrial() {
  const { origin } = window.location;
  const parts = ['moved=1'];
  // Where they came from would be lost on the way: the new browser only knows it was pasted.
  const query = new URLSearchParams(window.location.search);
  const source = thisVisitSource();
  if (!query.has('utm_source') && !query.has('ref') && !['direct', 'other'].includes(source)) query.set('utm_source', source);
  const search = String(query) ? `?${query}` : '';
  let { pathname } = window.location;
  if (canTryHere()) {
    pathname = '/'; // Where they're read back, and where a visitor's own room is.
    const packed = packTrial(readTrial().ratings);
    if (packed) parts.push(`kept=${packed}`);
    if (hasOwnRoom()) parts.push(`room=${packRoom(readRoom())}`);
    if (readHost()) parts.push(`host=${readHost()}`);
  }
  return `${origin}${pathname}${search}#${parts.join('&')}`;
}
