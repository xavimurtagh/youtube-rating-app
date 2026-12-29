/**
 * A record sleeve for a video, drawn from its title alone (never a still), so
 * it can hang on the wall and go on a card people save. The same title always
 * gets the same sleeve.
 */
const TAU = Math.PI * 2;
const FACE = 'Caprasimo, Georgia, serif';

/** [ground, pattern, lettering] */
const INKS = [
  ['#e2622a', '#ffe9cf', '#3a1c14'],
  ['#1f5a5c', '#f7d98a', '#f6efe0'],
  ['#f2b43a', '#a8322a', '#3a1c14'],
  ['#7d3b5e', '#f7b8a8', '#fff0e0'],
  ['#2f4a86', '#f09a5a', '#fdf0dc'],
  ['#efe2cc', '#c93f34', '#2a1c18'],
  ['#3f7a4a', '#f4e0a0', '#fbf6e4'],
  ['#1c1a2e', '#e88aa0', '#fdf0dc'],
];

function mixed(text) {
  let a = 5312;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619) >>> 0;
  return (a ^ (a >>> 13)) >>> 0;
}

const PATTERNS = [
  (g, s) => {
    for (let i = 0; i < 5; i++) {
      g.lineWidth = s * 0.035;
      g.beginPath();
      g.arc(s * 0.68, s * 0.34, s * (0.07 + i * 0.085), 0, TAU);
      g.stroke();
    }
  },
  (g, s) => {
    for (let i = 0; i < 14; i++) {
      const p = (i / 14) * TAU;
      g.beginPath();
      g.moveTo(s * 0.5, s * 0.46);
      g.arc(s * 0.5, s * 0.46, s, p, p + TAU / 28);
      g.fill();
    }
  },
  (g, s) => {
    g.beginPath();
    g.arc(s * 0.5, s * 0.56, s * 0.33, Math.PI, 0);
    g.fill();
    for (let i = 0; i < 4; i++) g.fillRect(s * 0.17, s * (0.6 + i * 0.045), s * 0.66, s * 0.018);
  },
  (g, s) => {
    for (let i = 0; i < 7; i++) {
      g.lineWidth = s * 0.04;
      g.beginPath();
      for (let j = 0; j <= 20; j++) g.lineTo((j / 20) * s, s * (0.08 + i * 0.085) + Math.sin(j * 0.75 + i * 0.5) * s * 0.022);
      g.stroke();
    }
  },
  (g, s) => {
    g.beginPath();
    g.arc(s * 0.34, s * 0.34, s * 0.2, 0, TAU);
    g.fill();
    g.globalAlpha = 0.75;
    g.beginPath();
    g.arc(s * 0.62, s * 0.4, s * 0.2, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  },
  (g, s, h) => {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 4; j++) {
        g.beginPath();
        g.arc(s * (0.14 + i * 0.18), s * (0.12 + j * 0.15), s * (0.03 + 0.032 * ((h >>> (i + j)) % 3)), 0, TAU);
        g.fill();
      }
  },
];

/** Breaks `title` into lines no wider than `width` at the context's current font. */
function lines(g, title, width) {
  const out = [''];
  for (const word of title.split(' ')) {
    const longer = `${out[out.length - 1]} ${word}`.trim();
    if (g.measureText(longer).width > width && out[out.length - 1]) out.push(word);
    else out[out.length - 1] = longer;
  }
  return out;
}

/** The biggest size, from `from` down to `to`, at which the title sets in `max` lines within `height`. */
function setTitle(g, title, { width, max, from, to, height = Infinity }) {
  let size = from;
  let set;
  for (;;) {
    g.font = `${size}px ${FACE}`;
    set = lines(g, title, width);
    if ((set.length <= max && set.length * size * 1.04 <= height && set.every((l) => g.measureText(l).width <= width * 1.03)) || size <= to) break;
    size *= 0.94;
  }
  if (set.length > max) {
    set = set.slice(0, max);
    set[max - 1] = `${set[max - 1].replace(/[\s,.:;…–—-]+$/, '')}…`;
  }
  return { size, set };
}

/**
 * Which colours and pattern each title gets. It follows from the title, unless
 * one before it on the same wall already has them: no two sleeves look alike.
 */
export function designs(titles) {
  const inks = new Set();
  const patterns = new Set();
  return titles.map((title) => {
    const h = mixed(title);
    let ink = h % INKS.length;
    while (inks.has(ink) && inks.size < INKS.length) ink = (ink + 3) % INKS.length;
    let pattern = (h >>> 3) % PATTERNS.length;
    while (patterns.has(pattern) && patterns.size < PATTERNS.length) pattern = (pattern + 1) % PATTERNS.length;
    inks.add(ink);
    patterns.add(pattern);
    return { h, ink, pattern };
  });
}

/** `design` is from `designs`. Without a score, there's no badge. */
export function drawSleeve(g, x, y, s, title, score, design) {
  const { h } = design;
  const [ground, pattern, ink] = INKS[design.ink];
  g.save();
  g.translate(x, y);
  g.fillStyle = '#0003';
  g.fillRect(s * 0.03, s * 0.035, s, s);
  g.beginPath();
  g.rect(0, 0, s, s);
  g.clip();
  g.fillStyle = ground;
  g.fillRect(0, 0, s, s);
  g.fillStyle = g.strokeStyle = pattern;
  PATTERNS[design.pattern](g, s, h);

  g.fillStyle = ground;
  g.fillRect(0, s * 0.625, s, s * 0.375);
  g.fillStyle = ink;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const { size, set } = setTitle(g, title, { width: s * 0.86, max: 3, from: s * 0.145, to: s * 0.088, height: s * 0.325 });
  set.forEach((l, i) => g.fillText(l, s * 0.07, s * 0.665 + size * (0.72 + i * 1.04), s * 0.88));

  if (score != null) {
    g.fillStyle = ink;
    g.beginPath();
    g.arc(s * 0.88, s * 0.12, s * 0.085, 0, TAU);
    g.fill();
    g.fillStyle = ground;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${s * 0.105}px ${FACE}`;
    g.fillText(score, s * 0.88, s * 0.126);
  }
  g.restore();
}

/** What the laptop shows while a picture loads, and always on a card: the title, set large. */
export function titleCard(title, note) {
  const k = document.createElement('canvas');
  k.width = 768;
  k.height = 432;
  const g = k.getContext('2d');
  const [ground, pattern, ink] = INKS[mixed(title) % INKS.length];
  g.fillStyle = ground;
  g.fillRect(0, 0, 768, 432);
  g.fillStyle = pattern;
  g.beginPath();
  g.arc(660, 88, 60, 0, TAU);
  g.fill();
  g.fillStyle = ink;
  const { size, set } = setTitle(g, title, { width: 660, max: 3, from: 84, to: 44 });
  set.forEach((l, i) => g.fillText(l, 48, (note ? 356 : 384) - (set.length - 1 - i) * size * 1.02));
  if (note) {
    g.font = '30px "Gochi Hand", cursive';
    g.fillText(note, 50, 402);
  }
  return k;
}
