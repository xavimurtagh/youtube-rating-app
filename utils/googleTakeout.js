// Extract a YouTube video ID from a watch/short/embed URL.
export function extractVideoId(url) {
  if (!url) return null;

  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/v\/([a-zA-Z0-9_-]{11})/
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }

  return null;
}

// Pure parser for the YouTube watch-history JSON array from Google Takeout.
// Returns an array of normalized video objects. Exported for testing.
export function parseWatchHistory(data) {
  const videos = [];
  if (!Array.isArray(data)) return videos;

  for (const item of data) {
    if (!item || !item.titleUrl || !item.title) continue;
    const videoId = extractVideoId(item.titleUrl);
    if (!videoId) continue;

    videos.push({
      id: videoId,
      title: item.title.replace('Watched ', ''),
      channel: item.subtitles && item.subtitles[0] ? item.subtitles[0].name : 'Unknown Channel',
      watchedAt: item.time || null,
      url: item.titleUrl,
      description: ''
    });
  }
  return videos;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
function decode(text) {
  return String(text || '')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, code) => {
      if (code[0] === '#') {
        const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : m;
      }
      return ENTITIES[code.toLowerCase()] ?? m;
    })
    .replace(/[  ]/g, ' ')
    .trim();
}

/**
 * Takeout's default format: watch-history.html, one cell per watch:
 *   Watched <a href="…watch?v=ID">Title</a><br><a href="…/channel/…">Channel</a><br>5 Jan 2026, 22:12:03 GMT
 * The date is written in the account's language, so it's read when the
 * browser can and left out when it can't. Exported for testing.
 */
export function parseWatchHistoryHtml(html) {
  const videos = [];
  const cells = String(html || '').split(/<div class="content-cell[^"]*mdl-typography--body-1[^"]*">/).slice(1);
  for (const raw of cells) {
    const cell = raw.slice(0, raw.indexOf('</div>') >= 0 ? raw.indexOf('</div>') : undefined);
    const links = [...cell.matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/g)];
    if (!links.length) continue;
    const id = extractVideoId(decode(links[0][1]));
    if (!id) continue;
    const parts = cell.split(/<br\s*\/?>/);
    const when = decode(parts[parts.length - 1].replace(/<[^>]+>/g, ''));
    const t = Date.parse(when.replace(/\s+[A-Z]{2,5}$/, ''));
    videos.push({
      id,
      title: decode(links[0][2]),
      channel: links[1] ? decode(links[1][2]) : 'Unknown Channel',
      watchedAt: Number.isFinite(t) ? new Date(t).toISOString() : null,
      url: `https://www.youtube.com/watch?v=${id}`,
      description: '',
    });
  }
  return videos;
}

/** Reads the history out of whatever Takeout gave: the JSON, the HTML, or the whole zip. */
export function parseTakeoutText(content) {
  const text = String(content || '').replace(/^﻿/, '');
  if (/^\s*\[/.test(text)) return parseWatchHistory(JSON.parse(text));
  const embedded = text.match(/var data = (\[.*?\]);/s);
  if (embedded) return parseWatchHistory(JSON.parse(embedded[1]));
  if (/content-cell/.test(text)) return parseWatchHistoryHtml(text);
  throw new Error('That file doesn’t look like a watch history.');
}

/** The history file inside a Takeout zip, wherever Google put it and whatever the language. */
async function fromZip(file) {
  const { unzip } = await import('fflate');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const files = await new Promise((resolve, reject) =>
    unzip(bytes, { filter: (f) => /(^|\/)[^/]*history[^/]*\.(json|html)$/i.test(f.name) && !/search/i.test(f.name) }, (err, out) => (err ? reject(err) : resolve(out)))
  );
  const names = Object.keys(files).sort((a, b) => Number(/watch/i.test(b)) - Number(/watch/i.test(a)) || Number(/\.json$/i.test(b)) - Number(/\.json$/i.test(a)));
  if (!names.length) throw new Error('There’s no watch history in that zip. Check “history” was ticked when you made it.');
  return new TextDecoder().decode(files[names[0]]);
}

export async function parseGoogleTakeoutFile(file) {
  try {
    const isZip = /\.zip$/i.test(file.name) || file.type === 'application/zip' || file.type === 'application/x-zip-compressed';
    const content = isZip ? await fromZip(file) : await file.text();
    const videos = parseTakeoutText(content);
    if (!videos.length) throw new Error('That file had no videos in it.');
    return { videos, totalCount: videos.length, parsedAt: new Date().toISOString() };
  } catch (error) {
    console.error('Takeout import failed:', error);
    throw new Error(error && /history|videos|zip/.test(error.message) ? error.message : 'We couldn’t read that file. Try the watch history from Google Takeout.');
  }
}

export function validateTakeoutFile(file) {
  if (!file) {
    return { valid: false, error: 'No file provided' };
  }

  if (!/\.(json|html?|zip)$/i.test(file.name || '')) {
    return { valid: false, error: 'Choose the zip from Google Takeout, or the watch-history file inside it.' };
  }

  if (file.size > 200 * 1024 * 1024) {
    return { valid: false, error: 'That’s too big to be just your history. Make the export again with only “history” ticked.' };
  }

  return { valid: true };
}

export function escapeHtml(text) {
  if (!text) return '';
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}
