/**
 * Editions: the print styles a member can choose for a card. Each is a set of
 * inks and a paper, plus the texture that makes it look printed rather than
 * rendered: grain, a riso's off-register second ink, a cyanotype's brushed
 * edge. Textures come from a seeded random source, so a member's card looks
 * the same every time it's drawn, and different from everyone else's.
 *
 * The app itself keeps one look (light and dark); editions are only for the
 * things people take away. Client-side only (canvas).
 */

export const EDITIONS = {
  programme: {
    name: 'Programme',
    paper: '#f3efe7',
    ink: '#1a1815',
    ink2: '#534d45',
    ink3: '#6c655c',
    accent: '#c0651e',
    deboss: '#e6dfd1',
    rule: '#d6cfc3',
    grain: { color: '26,24,21', amount: 0.035 },
    pens: ['#1a1815', '#c0651e', '#2f5d8a'],
  },
  late: {
    name: 'Late show',
    paper: '#13120f',
    ink: '#ece6da',
    ink2: '#b6aea1',
    ink3: '#8a8176',
    accent: '#e29b4c',
    deboss: '#201e1a',
    rule: '#3a3630',
    grain: { color: '236,230,218', amount: 0.03 },
    pens: ['#ece6da', '#e29b4c', '#8fb7d9'],
  },
  riso: {
    name: 'Riso',
    paper: '#f5f2e9',
    ink: '#0078bf',
    ink2: '#0078bf',
    ink3: '#3b8fc3',
    accent: '#ff48b0',
    deboss: '#ff48b0',
    rule: '#c9dbe9',
    overprint: true,
    grain: { color: '0,120,191', amount: 0.05 },
    pens: ['#0078bf', '#ff48b0', '#1a1815'],
  },
  cyanotype: {
    name: 'Cyanotype',
    paper: '#f1ede4',
    coat: '#1e3d72',
    ink: '#eef2f4',
    ink2: '#c3d0e2',
    ink3: '#a9bbd4',
    accent: '#ffffff',
    deboss: '#264883',
    rule: '#4a68a0',
    grain: { color: '238,242,244', amount: 0.035 },
    pens: ['#eef2f4', '#f2d16b', '#ff9a8b'],
  },
};

export const EDITION_ORDER = ['programme', 'late', 'riso', 'cyanotype'];

/** A small seeded random source (mulberry32). */
export function seeded(seed) {
  let a = seed >>> 0 || 1;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number from a string, to seed a member's card. */
export function seedOf(text) {
  let h = 2166136261;
  for (let i = 0; i < String(text).length; i++) {
    h ^= String(text).charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Lays the paper: the ground colour, and for a cyanotype the blue coat brushed
 * on by hand, with a ragged edge where the brush ran out.
 */
export function paintPaper(ctx, W, H, e, rng) {
  ctx.fillStyle = e.paper;
  ctx.fillRect(0, 0, W, H);
  if (!e.coat) return;

  const inset = Math.round(W * 0.035);
  ctx.save();
  ctx.beginPath();
  const steps = 60;
  const edge = (from, to, n, jitter) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = from[0] + (to[0] - from[0]) * t + (rng() - 0.5) * jitter;
      const y = from[1] + (to[1] - from[1]) * t + (rng() - 0.5) * jitter;
      ctx.lineTo(x, y);
    }
  };
  ctx.moveTo(inset, inset);
  edge([inset, inset], [W - inset, inset], steps, 18);
  edge([W - inset, inset], [W - inset, H - inset], steps, 18);
  edge([W - inset, H - inset], [inset, H - inset], steps, 18);
  edge([inset, H - inset], [inset, inset], steps, 18);
  ctx.closePath();
  ctx.fillStyle = e.coat;
  ctx.fill();
  ctx.clip();
  // Uneven exposure: soft patches a shade lighter and darker.
  for (let i = 0; i < 90; i++) {
    const r = 40 + rng() * 220;
    ctx.beginPath();
    ctx.arc(rng() * W, rng() * H, r, 0, Math.PI * 2);
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(5,15,45,0.06)';
    ctx.fill();
  }
  // Brush strokes along the coat, left to right.
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = '#0b1d40';
  for (let i = 0; i < 46; i++) {
    const y = rng() * H;
    ctx.lineWidth = 2 + rng() * 10;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + (rng() - 0.5) * 40, W * 0.7, y + (rng() - 0.5) * 40, W, y + (rng() - 0.5) * 30);
    ctx.stroke();
  }
  ctx.restore();
}

/** Grain over everything: fine specks of ink and of paper, like a print. */
export function paintGrain(ctx, W, H, e, rng) {
  const { color, amount } = e.grain;
  const n = Math.round(W * H * amount * 0.25);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(${color},${(rng() * 0.18).toFixed(3)})`;
    ctx.fillRect(rng() * W, rng() * H, 1 + rng() * 1.4, 1 + rng() * 1.4);
  }
  if (e.overprint) {
    // Riso ink drops out in places: paper-coloured flecks across the inks.
    for (let i = 0; i < n * 0.4; i++) {
      ctx.fillStyle = `rgba(245,242,233,${(0.25 + rng() * 0.5).toFixed(2)})`;
      ctx.fillRect(rng() * W, rng() * H, 1 + rng() * 2, 1 + rng() * 2);
    }
  }
}

/** How far a riso's second ink lands from where it should, in pixels. */
export function misregistration(rng) {
  return { dx: Math.round((rng() - 0.5) * 8), dy: Math.round((rng() - 0.5) * 6) };
}
