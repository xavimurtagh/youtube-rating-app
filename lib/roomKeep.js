import { DEFAULT_ROOM, LOOK_COOKIE, cleanRoom, isMemberId } from './room';

/** Where someone's room is kept: this browser, and nowhere else. */
const KEY = 'matinee_room';

export function readRoom() {
  try {
    return cleanRoom(JSON.parse(localStorage.getItem(KEY) || 'null'));
  } catch {
    return DEFAULT_ROOM;
  }
}

export function writeRoom(room) {
  const next = cleanRoom(room);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private browsing: it lasts as long as the page does.
  }
  return next;
}

/** True once they've changed anything, so a link carries only rooms worth carrying. */
export function hasOwnRoom() {
  try {
    return localStorage.getItem(KEY) != null;
  } catch {
    return false;
  }
}

/** Room or plain. A cookie, so the server can send the right page first time. */
export function writeLook(look) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${LOOK_COOKIE}=${look}; Path=/; Max-Age=${365 * 86400}; SameSite=Lax${secure}`;
}

const SENT = 'matinee_sent';

/** The last room they sent, so opening their own link doesn't match them with themselves. */
export function writeSent(packed) {
  try {
    localStorage.setItem(SENT, packed);
  } catch {
    // Private browsing: their own link will look like anyone's.
  }
}

export function isSent(hash) {
  try {
    const kept = localStorage.getItem(SENT);
    return !!kept && kept === hash.replace(/^#/, '');
  } catch {
    return false;
  }
}

const HOST = 'matinee_host';
const HOST_DAYS = 7;

/** Whose room they've been round to, when that person can be followed, so it can be offered once they've signed in. */
export function writeHost(id) {
  if (!isMemberId(id)) return;
  try {
    localStorage.setItem(HOST, JSON.stringify({ id, at: Date.now() }));
  } catch {
    // Private browsing: they won't be asked.
  }
}

export function readHost() {
  try {
    const kept = JSON.parse(localStorage.getItem(HOST) || 'null');
    return kept && isMemberId(kept.id) && Date.now() - Number(kept.at) < HOST_DAYS * 864e5 ? kept.id : null;
  } catch {
    return null;
  }
}

export function clearHost() {
  try {
    localStorage.removeItem(HOST);
  } catch {
    // Nothing was kept.
  }
}
