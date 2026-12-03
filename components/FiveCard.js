import { fontsReady, wrap, text } from './StoryCard';
import { EDITIONS, seeded, seedOf, paintPaper, paintGrain, misregistration } from '../lib/editions';
import { fiveHeading, fiveYear } from '../lib/five';
import { BRAND } from '../lib/brand';

/**
 * The Your five card: a programme's running order, set in type only (never a
 * YouTube still), in the edition and shape the member picks. It's the base the
 * member then draws and writes on (components/InkLayer.js).
 */

export const SHAPES = {
  story: { w: 1080, h: 1920, label: 'Story' },
  post: { w: 1080, h: 1350, label: 'Post' },
  square: { w: 1080, h: 1080, label: 'Square' },
};

const SERIF = '"Newsreader Variable", Newsreader, Georgia, serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';

const LAYOUT = {
  story: { pad: 92, label: 150, head: 176, afterHead: 74, title: 54, lines: 2, notes: true, foot: 330 },
  post: { pad: 80, label: 118, head: 132, afterHead: 52, title: 46, lines: 2, notes: true, foot: 205 },
  square: { pad: 72, label: 100, head: 104, afterHead: 40, title: 40, lines: 1, notes: false, foot: 150 },
};

/** Text in one of the edition's inks. A riso's second ink (the accent) lands a little off-register. */
function painter(ctx, e, reg) {
  return (value, x, y, { font, tone = 'ink', spacing = '0px', align = 'left' }) => {
    const color = e[tone] || e.ink;
    if (e.overprint && tone === 'accent') {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      text(ctx, value, x + reg.dx, y + reg.dy, { font, color, spacing, align });
      ctx.restore();
    } else {
      text(ctx, value, x, y, { font, color, spacing, align });
    }
  };
}

/** The largest size, at most `size`, at which every line fits `width`. */
function fitSize(ctx, lines, family, size, width, italicLast = true) {
  let s = size;
  while (s > 40) {
    const fits = lines.every((line, i) => {
      ctx.font = `${italicLast && i === lines.length - 1 ? 'italic ' : ''}400 ${s}px ${family}`;
      return ctx.measureText(line).width <= width;
    });
    if (fits) return s;
    s -= 4;
  }
  return s;
}

/**
 * Draws the rows of the five from y, at scale s. With draw false it only
 * measures. Returns the height used.
 */
function rows(ctx, paint, { five, what, showScores, L, W, y0, s, draw }) {
  const x = L.pad;
  const width = W - L.pad * 2;
  let y = y0;
  const numW = Math.round(92 * s);
  const titleSize = Math.round(L.title * s);
  const metaSize = Math.max(20, Math.round(28 * s));
  const noteSize = Math.round(titleSize * 0.68);
  const gap = Math.round(30 * s);

  const list = (items, isCreators) => {
    for (const item of items) {
      const title = isCreators ? item.name : item.title;
      ctx.font = `400 ${titleSize}px ${SERIF}`;
      const lines = wrap(ctx, title, width - numW, L.lines);
      const top = y;
      if (draw) paint(String(item.position), x, top + titleSize * 0.92, { font: `italic 400 ${Math.round(titleSize * 1.5)}px ${SERIF}`, tone: 'accent' });
      for (const line of lines) {
        y += Math.round(titleSize * 1.1);
        if (draw) paint(line, x + numW, y - Math.round(titleSize * 0.2), { font: `400 ${titleSize}px ${SERIF}`, spacing: '-0.5px' });
      }
      const meta = isCreators ? '' : [item.channel, showScores && item.score ? `rated ${item.score}` : ''].filter(Boolean).join('  ·  ');
      if (meta) {
        y += Math.round(metaSize * 1.55);
        if (draw) paint(meta, x + numW, y - Math.round(metaSize * 0.3), { font: `500 ${metaSize}px ${MONO}`, tone: 'ink3', spacing: '1px' });
      }
      if (L.notes && item.note) {
        ctx.font = `italic 400 ${noteSize}px ${SERIF}`;
        const [noteLine] = wrap(ctx, item.note, width - numW, 1);
        y += Math.round(noteSize * 1.4);
        if (draw) paint(noteLine, x + numW, y - Math.round(noteSize * 0.25), { font: `italic 400 ${noteSize}px ${SERIF}`, tone: 'ink2' });
      }
      y += gap;
    }
  };

  const showVideos = what !== 'creators' && five.videos.length > 0;
  const showCreators = what !== 'videos' && five.creators.length > 0;

  if (showVideos) list(five.videos, false);

  if (showCreators && showVideos) {
    // Both: the creators as a short second bill, names only.
    y += Math.round(8 * s);
    if (draw) paint('AND FIVE CREATORS', x, y + metaSize, { font: `500 ${metaSize}px ${MONO}`, tone: 'ink3', spacing: '4px' });
    y += Math.round(metaSize * 2.2);
    const nameSize = Math.round(titleSize * 0.8);
    if (L.lines === 1) {
      ctx.font = `400 ${nameSize}px ${SERIF}`;
      const lines = wrap(ctx, five.creators.map((c) => c.name).join('  ·  '), width, 2);
      for (const line of lines) {
        y += Math.round(nameSize * 1.2);
        if (draw) paint(line, x, y, { font: `400 ${nameSize}px ${SERIF}` });
      }
    } else {
      for (const c of five.creators) {
        y += Math.round(nameSize * 1.25);
        if (draw) {
          paint(String(c.position), x, y, { font: `italic 400 ${nameSize}px ${SERIF}`, tone: 'accent' });
          ctx.font = `400 ${nameSize}px ${SERIF}`;
          const [line] = wrap(ctx, c.name, width - numW, 1);
          paint(line, x + numW, y, { font: `400 ${nameSize}px ${SERIF}` });
        }
      }
    }
  } else if (showCreators) {
    list(five.creators, true);
  }
  return y - y0;
}

/**
 * Draws a five card onto `canvas`.
 * opts: { five: { owner, videos, creators }, what: videos|creators|both,
 *   heading: five|watch|year, edition, shape, showScores, sign, host }
 */
export async function drawFiveCard(canvas, opts) {
  await fontsReady();
  const shape = SHAPES[opts.shape] ? opts.shape : 'story';
  const { w: W, h: H } = SHAPES[shape];
  const L = LAYOUT[shape];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const e = EDITIONS[opts.edition] || EDITIONS.programme;
  const rng = seeded(seedOf(`${opts.five.owner?.id || 'five'}:${opts.edition}`));
  const reg = misregistration(rng);
  const paint = painter(ctx, e, reg);

  paintPaper(ctx, W, H, e, rng);

  // The poster numeral: a huge 5, debossed (a riso prints it as a pale wash of its second ink).
  ctx.save();
  if (e.overprint) {
    ctx.globalAlpha = 0.16;
    ctx.globalCompositeOperation = 'multiply';
  }
  text(ctx, '5', W + Math.round(W * 0.05), Math.round(H * (shape === 'story' ? 0.5 : 0.78)), {
    font: `italic 300 ${Math.round(Math.min(H * 0.62, W * 1.15))}px ${SERIF}`,
    color: e.deboss,
    align: 'right',
  });
  ctx.restore();

  // Label and heading.
  const year = fiveYear();
  paint(`${BRAND.name.toUpperCase()} · ${year}`, L.pad, L.label, { font: `500 ${Math.round(L.title * 0.52)}px ${MONO}`, tone: 'ink3', spacing: '5px' });
  const [line1, line2] = fiveHeading(opts.heading || 'five');
  const headSize = fitSize(ctx, [line1, line2], SERIF, L.head, W - L.pad * 2);
  let y = L.label + Math.round(headSize * 1.12);
  paint(line1, L.pad, y, { font: `400 ${headSize}px ${SERIF}`, spacing: '-3px' });
  y += Math.round(headSize * 0.98);
  paint(line2, L.pad, y, { font: `italic 400 ${headSize}px ${SERIF}`, spacing: '-3px', tone: e.overprint ? 'accent' : 'ink' });
  y += L.afterHead;

  // The rows, at the largest scale that fits above the footer.
  const room = H - L.foot - y;
  const args = { five: opts.five, what: opts.what || 'videos', showScores: opts.showScores !== false, L, W, y0: y };
  let s = 1;
  for (const candidate of [1, 0.93, 0.86, 0.8, 0.74, 0.68, 0.62, 0.56, 0.5]) {
    s = candidate;
    if (rows(ctx, paint, { ...args, s, draw: false }) <= room) break;
  }
  rows(ctx, paint, { ...args, s, draw: true });

  // The footer: five sprocket marks, the signature, and where to make your own.
  const host = opts.host || '';
  const address = opts.address || `${host}/five`;
  const mark = shape === 'story' ? 1 : shape === 'post' ? 0.8 : 0.66;
  const markY = H - L.foot + Math.round(60 * mark);
  for (let i = 0; i < 5; i++) {
    ctx.save();
    if (e.overprint) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.translate(reg.dx, reg.dy);
    }
    ctx.fillStyle = e.accent;
    ctx.beginPath();
    const mx = L.pad + i * Math.round(34 * mark);
    if (ctx.roundRect) ctx.roundRect(mx, markY, Math.round(17 * mark), Math.round(40 * mark), 3);
    else ctx.rect(mx, markY, Math.round(17 * mark), Math.round(40 * mark));
    ctx.fill();
    ctx.restore();
  }
  if (opts.sign && opts.five.owner?.name) {
    const first = String(opts.five.owner.name).split(/\s+/)[0].slice(0, 24);
    paint(`— ${first}`, W - L.pad, markY + Math.round(36 * mark), { font: `italic 400 ${Math.round(60 * mark)}px ${SERIF}`, tone: 'accent', align: 'right' });
  }
  if (shape === 'story') {
    paint('Make yours', L.pad, H - 178, { font: `italic 400 56px ${SERIF}` });
    paint(address, L.pad, H - 112, { font: `500 30px ${MONO}`, tone: 'ink2' });
  } else {
    paint(`Make yours · ${address}`, L.pad, H - Math.round(64 * mark), { font: `500 ${Math.round(30 * mark)}px ${MONO}`, tone: 'ink2' });
  }

  paintGrain(ctx, W, H, e, rng);
  return canvas;
}
