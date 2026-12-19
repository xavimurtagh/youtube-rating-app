/**
 * Story cards: 1080 × 1920 images to post to Instagram or TikTok stories,
 * drawn in the browser with the app's own typefaces. Typographic only: no
 * video stills (YouTube's images can't be drawn into an image people save),
 * which suits the programme look anyway.
 *
 *   poll     the poll itself: "Nominate the best of YouTube in 2026"
 *   mine     your favourite nomination in each category
 *   nominee  one nominee: "Nominated · Video essay", for creators and fans
 *   year     your year in ratings (pages/year.js)
 */

import { categoriesWord, pollConfig } from '../lib/polls';
import { EDITIONS, paintGrain, paintPaper, seedOf, seeded } from '../lib/editions';

const W = 1080;
const H = 1920;
const PAD = 96;

const PALETTES = {
  light: { paper: '#f3efe7', deboss: '#e8e1d4', ink: '#1a1815', ink2: '#534d45', ink3: '#6c655c', rule: '#d6cfc3', accent: '#c0651e' },
  dark: { paper: '#13120f', deboss: '#1f1d19', ink: '#ece6da', ink2: '#b6aea1', ink3: '#8a8176', rule: '#3a3630', accent: '#e29b4c' },
};

const SERIF = '"Newsreader Variable", Newsreader, Georgia, serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const SANS = '"Schibsted Grotesk Variable", system-ui, sans-serif';

export async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load(`400 80px ${SERIF}`),
      document.fonts.load(`italic 400 80px ${SERIF}`),
      document.fonts.load(`500 28px ${MONO}`),
      document.fonts.load(`400 32px ${SANS}`),
    ]);
  } catch {
    // Fall back to whatever the browser has; the card still draws.
  }
}

/** Break text into at most `max` lines that fit `width`, ending with … if cut. */
export function wrap(ctx, text, width, max) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  let last = kept[max - 1];
  while (last.length > 1 && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1).trimEnd();
  kept[max - 1] = `${last}…`;
  return kept;
}

export function text(ctx, value, x, y, { font, color, spacing = '0px', align = 'left' }) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing;
  ctx.fillText(value, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

/** Ten sprocket marks; `lit` of them in amber. */
function sprockets(ctx, x, y, lit, p) {
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i < lit ? p.accent : p.rule;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x + i * 36, y, 18, 42, 3);
    else ctx.rect(x + i * 36, y, 18, 42);
    ctx.fill();
  }
}

function frame(ctx, p, { year, label, numeral }) {
  if (p.edition) paintPaper(ctx, W, H, p.edition, p.rng);
  else {
    ctx.fillStyle = p.paper;
    ctx.fillRect(0, 0, W, H);
  }
  // The poster numeral, debossed into the paper: the year, or for a list, how many are on it.
  // A riso's second ink is let down so the words printed over it still read.
  if (p.overprint) ctx.globalAlpha = 0.35;
  text(ctx, numeral != null ? String(numeral) : `’${String(year).slice(2)}`, W + 60, 700, { font: `italic 400 760px ${SERIF}`, color: p.deboss, align: 'right', spacing: '-30px' });
  ctx.globalAlpha = 1;
  text(ctx, label, PAD, 170, { font: `500 30px ${MONO}`, color: p.ink3, spacing: '5px' });
}

function footer(ctx, p, { lit, cta, host, slug, note, path }) {
  sprockets(ctx, PAD, H - 420, lit, p);
  if (cta) text(ctx, cta, PAD, H - 280, { font: `italic 400 64px ${SERIF}`, color: p.ink });
  text(ctx, path || `${host}/polls/${slug}`, PAD, H - 200, { font: `500 36px ${MONO}`, color: p.ink2 });
  if (note) text(ctx, note, PAD, H - 140, { font: `400 32px ${SANS}`, color: p.ink3 });
}

/** The inks for a card: a chosen edition (lib/editions.js), or the reader's theme. */
function palette(data) {
  const e = data.edition && EDITIONS[data.edition];
  if (!e) return PALETTES[data.theme === 'dark' ? 'dark' : 'light'];
  // Seeded by what's on the card, so the same card always prints the same way.
  return { ...e, edition: e, rng: seeded(seedOf(JSON.stringify([data.kind, data.slug, data.items, data.nominee, data.list]))) };
}

function finish(ctx, canvas, p) {
  if (p.edition) paintGrain(ctx, W, H, p.edition, p.rng);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The card could not be drawn'))), 'image/png'));
}

/**
 * Draws a card and resolves to a PNG Blob.
 * data: { kind, theme, edition, year, slug, host, pollName, phase, closes, items, nominee }
 */
export async function drawStoryCard(data) {
  await fontsReady();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const p = palette(data);
  if (data.kind === 'list') return drawListCard(ctx, canvas, p, data);
  if (data.kind === 'year') return drawYearCard(ctx, canvas, p, data);
  const label = `${data.pollName.toUpperCase()} · ${data.year}`;
  const lit = { upcoming: 2, nominations: 5, voting: 8, counting: 9, results: 10 }[data.phase] || 5;
  const width = W - PAD * 2;
  frame(ctx, p, { year: data.year, label });

  if (data.kind === 'nominee') {
    const n = data.nominee;
    text(ctx, 'Nominated', PAD, 520, { font: `italic 400 190px ${SERIF}`, color: p.ink, spacing: '-4px' });
    text(ctx, `IN ${n.category.toUpperCase()}`, PAD, 620, { font: `500 32px ${MONO}`, color: p.accent, spacing: '5px' });
    ctx.font = `400 92px ${SERIF}`;
    const lines = wrap(ctx, n.title, width, 5);
    // The title and channel sit in the middle of the space between the
    // heading and the footer, however long the title is.
    const block = lines.length * 104 + (n.channel ? 70 : 0);
    let y = 700 + Math.max(0, (H - 520 - 700 - block) / 2) + 76;
    for (const line of lines) {
      text(ctx, line, PAD, y, { font: `400 92px ${SERIF}`, color: p.ink, spacing: '-1px' });
      y += 104;
    }
    if (n.channel) text(ctx, n.channel, PAD, y + 30, { font: `400 40px ${SANS}`, color: p.ink2 });
    const cta = data.phase === 'nominations' ? 'Second the nomination' : data.phase === 'voting' ? 'Rate it on the ballot' : 'See the results';
    footer(ctx, p, { lit, cta, host: data.host, slug: data.slug, note: data.closes });
  } else if (data.kind === 'mine' && data.items && data.items.length) {
    // Your favourite in each category you've filled, in the poll's order.
    text(ctx, 'My', PAD, 400, { font: `400 160px ${SERIF}`, color: p.ink, spacing: '-4px' });
    text(ctx, 'favourites', PAD, 550, { font: `italic 400 160px ${SERIF}`, color: p.ink, spacing: '-4px' });
    const groups = data.items;
    const others = groups.reduce((sum, g) => sum + (g.others || 0), 0);
    // The biggest type that fits everything between the heading and the footer.
    const top = 680;
    const room = H - 480 - top - (others ? 70 : 0);
    const sizes = [
      { size: 56, lineH: 64, lines: 2, gap: 34 },
      { size: 50, lineH: 58, lines: 2, gap: 26 },
      // A whole title in smaller type reads better than a bigger one cut short.
      { size: 44, lineH: 50, lines: 2, gap: 20 },
      { size: 40, lineH: 46, lines: 2, gap: 16 },
      { size: 48, lineH: 56, lines: 1, gap: 22 },
      { size: 42, lineH: 50, lines: 1, gap: 14 },
      { size: 38, lineH: 44, lines: 1, gap: 12 },
    ];
    const laid = (s) => {
      ctx.font = `400 ${s.size}px ${SERIF}`;
      const rows = groups.map((g) => wrap(ctx, g.favourite, width, s.lines));
      const height = rows.reduce((sum, r) => sum + s.lineH + r.length * s.lineH + s.gap, 0) - s.gap;
      return { ...s, rows, height };
    };
    let fit = laid(sizes[sizes.length - 1]);
    for (const s of sizes) {
      const l = laid(s);
      if (l.height <= room) {
        fit = l;
        break;
      }
    }
    let y = top;
    groups.forEach((group, i) => {
      text(ctx, group.category.toUpperCase(), PAD, y, { font: `500 26px ${MONO}`, color: p.accent, spacing: '4px' });
      y += fit.lineH;
      for (const line of fit.rows[i]) {
        text(ctx, line, PAD, y, { font: `400 ${fit.size}px ${SERIF}`, color: p.ink });
        y += fit.lineH;
      }
      y += fit.gap;
    });
    if (others) {
      text(ctx, `and ${others} more nominated`, PAD, y + 20, { font: `italic 400 40px ${SERIF}`, color: p.ink2 });
    }
    footer(ctx, p, { lit, cta: data.phase === 'nominations' ? 'Nominate yours' : 'Rate the nominees', host: data.host, slug: data.slug, note: data.closes });
  } else {
    text(ctx, 'The best of', PAD, 560, { font: `400 150px ${SERIF}`, color: p.ink, spacing: '-4px' });
    text(ctx, 'YouTube in', PAD, 720, { font: `400 150px ${SERIF}`, color: p.ink, spacing: '-4px' });
    text(ctx, String(data.year), PAD, 880, { font: `italic 400 150px ${SERIF}`, color: p.ink, spacing: '-4px' });
    ctx.font = `400 46px ${SERIF}`;
    let y = 1020;
    const config = pollConfig(data.slug);
    const count = config ? categoriesWord(config) : 'Seven categories';
    for (const line of wrap(ctx, `${count}, chosen by members. Every vote is a rating.`, width, 3)) {
      text(ctx, line, PAD, y, { font: `400 46px ${SERIF}`, color: p.ink2 });
      y += 60;
    }
    const cta = data.phase === 'voting' ? 'Rate the nominees' : data.phase === 'results' || data.phase === 'counting' ? 'See the results' : 'Nominate yours';
    footer(ctx, p, { lit, cta, host: data.host, slug: data.slug, note: data.closes });
  }

  return finish(ctx, canvas, p);
}

/** A list's card: its title, who made it, how long it runs, and the start of its running order. */
function drawListCard(ctx, canvas, p, data) {
  const l = data.list;
  const width = W - PAD * 2;
  frame(ctx, p, { year: data.year, label: `${String(data.brand || '').toUpperCase()} · ${l.tiers ? 'A TIER LIST' : 'A LIST'}`, numeral: l.count });
  ctx.font = `400 104px ${SERIF}`;
  const titleLines = wrap(ctx, l.title, width, 4);
  let y = 430;
  for (const line of titleLines) {
    text(ctx, line, PAD, y, { font: `400 104px ${SERIF}`, color: p.ink, spacing: '-2px' });
    y += 112;
  }
  if (l.by) {
    text(ctx, `by ${l.by}`, PAD, y + 10, { font: `italic 400 52px ${SERIF}`, color: p.ink2 });
    y += 70;
  }
  text(ctx, l.meta, PAD, y + 40, { font: `500 30px ${MONO}`, color: p.ink3, spacing: '2px' });
  y += 140;
  if (l.tiers && l.tiers.some((g) => g.tier)) return drawTiers(ctx, canvas, p, data, y);
  const room = H - 470 - y;
  const rowH = 66;
  const shown = l.titles.slice(0, Math.max(0, Math.floor(room / rowH)));
  shown.forEach((title, i) => {
    text(ctx, String(i + 1), PAD, y, { font: `italic 400 44px ${SERIF}`, color: p.accent });
    ctx.font = `400 42px ${SERIF}`;
    const [line] = wrap(ctx, title, width - 80, 1);
    text(ctx, line, PAD + 80, y, { font: `400 42px ${SERIF}`, color: p.ink });
    y += rowH;
  });
  if (l.count > shown.length && shown.length) {
    text(ctx, `and ${l.count - shown.length} more`, PAD + 80, y, { font: `italic 400 40px ${SERIF}`, color: p.ink2 });
  }
  footer(ctx, p, { lit: 10, cta: null, path: data.path });
  return finish(ctx, canvas, p);
}

/**
 * A tier list's card: each tier's letter, then its videos beside it, as many
 * as fit. Videos not placed in a tier yet are left off.
 */
function drawTiers(ctx, canvas, p, data, top) {
  const groups = data.list.tiers.filter((g) => g.tier && g.titles.length);
  const room = H - 470 - top;
  const indent = 140;
  const width = W - PAD * 2 - indent;
  // Whichever size shows the most titles, the bigger one on a tie.
  const sizes = [
    { size: 44, lineH: 56, gap: 40 },
    { size: 40, lineH: 50, gap: 32 },
    { size: 36, lineH: 44, gap: 26 },
    { size: 32, lineH: 40, gap: 20 },
  ];
  const plan = (s) => {
    let left = Math.floor((room - (groups.length - 1) * s.gap) / s.lineH);
    // Share the lines out a row at a time, so a long S tier doesn't crowd out D.
    const counts = groups.map(() => 0);
    let given = true;
    while (left > 0 && given) {
      given = false;
      groups.forEach((g, i) => {
        if (left > 0 && counts[i] < g.titles.length) {
          counts[i] += 1;
          left -= 1;
          given = true;
        }
      });
    }
    return { ...s, counts, shown: counts.reduce((sum, c) => sum + c, 0) };
  };
  let fit = plan(sizes[0]);
  for (const s of sizes.slice(1)) {
    const pl = plan(s);
    if (pl.shown > fit.shown) fit = pl;
  }
  let y = top;
  groups.forEach((g, i) => {
    const count = fit.counts[i];
    if (!count) return;
    text(ctx, g.tier, PAD, y + 14, { font: `400 ${Math.round(Math.min(fit.size * 2.2, (fit.lineH + fit.gap) * 0.95))}px ${SERIF}`, color: g.tier === 'S' ? p.accent : p.ink });
    const more = g.titles.length - count;
    const shown = g.titles.slice(0, more > 0 ? Math.max(1, count - 1) : count);
    for (const title of shown) {
      ctx.font = `400 ${fit.size}px ${SERIF}`;
      const [line] = wrap(ctx, title || 'A video', width, 1);
      text(ctx, line, PAD + indent, y, { font: `400 ${fit.size}px ${SERIF}`, color: p.ink });
      y += fit.lineH;
    }
    if (g.titles.length > shown.length && shown.length < count) {
      text(ctx, `and ${g.titles.length - shown.length} more`, PAD + indent, y, { font: `italic 400 ${fit.size - 4}px ${SERIF}`, color: p.ink2 });
      y += fit.lineH;
    }
    y += fit.gap;
  });
  footer(ctx, p, { lit: 10, cta: null, path: data.path });
  return finish(ctx, canvas, p);
}

/**
 * Your year: the count, what kind of rater you were, your favourites, and the
 * one where you disagreed with everyone. Whatever there's room for, in that order.
 */
function drawYearCard(ctx, canvas, p, data) {
  const y0 = data.recap;
  const width = W - PAD * 2;
  frame(ctx, p, { year: y0.year, label: `${String(data.brand || '').toUpperCase()} · MY YEAR` });
  text(ctx, `My ${y0.year}`, PAD, 400, { font: `400 170px ${SERIF}`, color: p.ink, spacing: '-4px' });
  text(ctx, 'in ratings', PAD, 560, { font: `italic 400 150px ${SERIF}`, color: p.ink, spacing: '-4px' });
  let y = 690;
  text(ctx, `${y0.count} ${y0.count === 1 ? 'video' : 'videos'} rated`, PAD, y, { font: `500 32px ${MONO}`, color: p.accent, spacing: '3px' });
  y += 110;
  if (y0.type) {
    text(ctx, y0.type.name, PAD, y, { font: `italic 400 84px ${SERIF}`, color: p.ink });
    y += 66;
    ctx.font = `400 40px ${SANS}`;
    for (const line of wrap(ctx, y0.type.line, width, 2)) {
      text(ctx, line, PAD, y, { font: `400 40px ${SANS}`, color: p.ink2 });
      y += 52;
    }
    y += 50;
  }
  const limit = H - 450;
  const reserve = y0.hotTake ? 150 : 0;
  if (y0.top && y0.top.length && y + 130 + reserve <= limit) {
    const tens = y0.top.every((t) => t.score === 10);
    text(ctx, tens ? 'MY 10S' : 'MY FAVOURITES', PAD, y, { font: `500 26px ${MONO}`, color: p.ink3, spacing: '4px' });
    y += 66;
    for (const t of y0.top.slice(0, 3)) {
      if (y + reserve > limit) break;
      ctx.font = `400 50px ${SERIF}`;
      const [line] = wrap(ctx, t.title || 'A video', width - (tens ? 0 : 80), 1);
      if (!tens) text(ctx, String(t.score), PAD, y, { font: `italic 400 50px ${SERIF}`, color: p.accent });
      text(ctx, line, PAD + (tens ? 0 : 80), y, { font: `400 50px ${SERIF}`, color: p.ink });
      y += 64;
    }
    y += 24;
  }
  if (y0.hotTake && y + 120 <= limit) {
    const h = y0.hotTake;
    text(ctx, 'MY HOT TAKE', PAD, y, { font: `500 26px ${MONO}`, color: p.ink3, spacing: '4px' });
    y += 62;
    ctx.font = `400 46px ${SERIF}`;
    const said = `I gave ${h.title || 'one'} ${h.yours === 8 || h.yours === 11 ? 'an' : 'a'} ${h.yours}. Everyone else: ${h.theirs}.`;
    for (const line of wrap(ctx, said, width, Math.max(1, Math.min(2, Math.floor((limit - y) / 58) + 1)))) {
      text(ctx, line, PAD, y, { font: `400 46px ${SERIF}`, color: p.ink });
      y += 58;
    }
  }
  footer(ctx, p, { lit: 10, cta: null, path: data.host });
  return finish(ctx, canvas, p);
}
