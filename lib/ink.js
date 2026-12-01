import { seeded } from './editions';

/**
 * What a member adds to a card by hand, and how it's drawn. Items are plain
 * data, so undo is just dropping the last one, and the same drawing is used on
 * screen and in the saved image.
 *
 *   { type: 'stroke', tool: 'pen'|'marker'|'eraser', color, size, points: [[x, y, weight], ...] }
 *   { type: 'text', x, y, text, color, size }
 *   { type: 'stamp', kind: 'date'|'admit', label, x, y, rot, color, seed }
 */

const SERIF = '"Newsreader Variable", Newsreader, Georgia, serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';

export const TOOLS = {
  pen: { label: 'Pen', size: 7 },
  marker: { label: 'Marker', size: 38 },
  text: { label: 'Write', size: 58 },
  stamp: { label: 'Stamp', size: 1 },
  eraser: { label: 'Rubber', size: 46 },
};

export const STAMPS = {
  date: { label: 'Today’s date' },
  admit: { label: 'Admit one', text: 'ADMIT ONE' },
};

/** "1 DEC 2026", as a date stamp would print it. */
export function stampDate(now = new Date()) {
  return now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '').toUpperCase();
}

function trace(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  if (points.length === 1) {
    ctx.lineTo(points[0][0] + 0.1, points[0][1] + 0.1);
    return;
  }
  for (let i = 1; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last[0], last[1]);
}

/** A pen line whose width follows the hand: slower and harder is thicker, like ink. */
function penLine(ctx, s, from = 1) {
  const pts = s.points;
  ctx.strokeStyle = s.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (pts.length === 1) {
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(pts[0][0], pts[0][1], s.size * 0.6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  for (let i = Math.max(1, from); i < pts.length; i++) {
    const [x0, y0, w0] = pts[i - 1];
    const [x1, y1, w1] = pts[i];
    ctx.lineWidth = s.size * (0.35 + 0.9 * ((w0 + w1) / 2));
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
}

export function drawStroke(ctx, s, from = 1) {
  if (!s.points.length) return;
  ctx.save();
  if (s.tool === 'pen') {
    penLine(ctx, s, from);
  } else {
    ctx.lineCap = s.tool === 'marker' ? 'butt' : 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = s.size;
    if (s.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = '#000';
    } else {
      ctx.globalAlpha = 0.36;
      ctx.strokeStyle = s.color;
    }
    trace(ctx, s.points);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawNote(ctx, t) {
  ctx.save();
  ctx.font = `italic 400 ${t.size}px ${SERIF}`;
  ctx.fillStyle = t.color;
  ctx.textBaseline = 'middle';
  ctx.fillText(t.text, t.x, t.y);
  ctx.restore();
}

/** A rubber stamp, slightly crooked, with the wear of a real one. */
export function drawStamp(ctx, st) {
  const label = st.label || 'ADMIT ONE';
  const probe = ctx.canvas.ownerDocument ? ctx.canvas.ownerDocument.createElement('canvas') : document.createElement('canvas');
  const p = probe.getContext('2d');
  const font = `500 40px ${MONO}`;
  p.font = font;
  if ('letterSpacing' in p) p.letterSpacing = '6px';
  const w = Math.ceil(p.measureText(label).width) + 64;
  const h = 84;
  probe.width = w + 20;
  probe.height = h + 20;
  const o = probe.getContext('2d');
  o.strokeStyle = st.color;
  o.fillStyle = st.color;
  o.lineWidth = 5;
  o.beginPath();
  if (o.roundRect) o.roundRect(10, 10, w, h, 8);
  else o.rect(10, 10, w, h);
  o.stroke();
  o.lineWidth = 2;
  o.beginPath();
  if (o.roundRect) o.roundRect(18, 18, w - 16, h - 16, 5);
  else o.rect(18, 18, w - 16, h - 16);
  o.stroke();
  o.font = font;
  if ('letterSpacing' in o) o.letterSpacing = '6px';
  o.textAlign = 'center';
  o.textBaseline = 'middle';
  o.fillText(label, 10 + w / 2 + 3, 10 + h / 2 + 2);
  // Wear: the ink didn't take everywhere.
  const rng = seeded(st.seed || 1);
  o.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) {
    o.globalAlpha = 0.25 + rng() * 0.75;
    o.fillRect(rng() * probe.width, rng() * probe.height, 1 + rng() * 3.5, 1 + rng() * 2.5);
  }
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.rot);
  ctx.globalAlpha = 0.9;
  ctx.drawImage(probe, -probe.width / 2, -probe.height / 2);
  ctx.restore();
}

/** Everything the member added, in order. */
export function drawInk(ctx, items) {
  for (const item of items) {
    if (item.type === 'stroke') drawStroke(ctx, item);
    else if (item.type === 'text') drawNote(ctx, item);
    else if (item.type === 'stamp') drawStamp(ctx, item);
  }
}
