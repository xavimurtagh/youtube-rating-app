// Extract and validate a YouTube video ID from a raw value, which may be a
// bare ID, a full watch URL, a youtu.be/embed short URL, or a malformed value
// from older data.
export function cleanVideoId(videoId) {
  if (!videoId) return null;
  if (typeof videoId !== 'string') videoId = String(videoId);

  let cleaned = videoId.trim();
  if (!cleaned) return null;

  // Full watch URL: pull the `v=` query parameter.
  const urlMatch = cleaned.match(/[?&]v=([a-zA-Z0-9_-]+)/);
  if (urlMatch) {
    cleaned = urlMatch[1];
  } else {
    // Short forms: youtu.be/<id>, /embed/<id>, /v/<id>, /shorts/<id>, /live/<id>
    const shortMatch = cleaned.match(/(?:youtu\.be\/|\/embed\/|\/v\/|\/shorts\/|\/live\/)([a-zA-Z0-9_-]+)/);
    if (shortMatch) cleaned = shortMatch[1];
  }

  // Strip any leftover prefix and keep only the first segment.
  cleaned = cleaned.replace(/^\??v=/, '');
  cleaned = cleaned.split(/[,&#?/]/)[0].trim();

  // A valid YouTube video ID is exactly 11 chars: letters, digits, - and _.
  return /^[a-zA-Z0-9_-]{11}$/.test(cleaned) ? cleaned : null;
}

export function getYouTubeUrl(videoId) {
  const cleanId = cleanVideoId(videoId);
  return cleanId ? `https://www.youtube.com/watch?v=${cleanId}` : null;
}

export function getThumbnailUrl(videoId, quality = 'maxresdefault') {
  const cleanId = cleanVideoId(videoId);
  return cleanId ? `https://img.youtube.com/vi/${cleanId}/${quality}.jpg` : null;
}

// Fallback that bypasses cleaning for already-valid IDs.
export function directVideoId(videoId) {
  if (typeof videoId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return videoId;
  }
  return null;
}

/**
 * YouTube's search results come HTML-escaped ("What&#39;s next?", "booze &amp;
 * smartphone"), unlike video details. Turn them back into plain text. React
 * escapes it again when it's shown, so this is safe to display.
 */
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function decodeEntities(text) {
  if (typeof text !== 'string' || text.indexOf('&') === -1) return text;
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
    }
    const named = NAMED[code.toLowerCase()];
    return named !== undefined ? named : whole;
  });
}
