import { useEffect, useRef, useState } from 'react';
import { drawInk, drawStroke, stampDate, TOOLS } from '../lib/ink';

/**
 * The layer a member draws and writes on, over a card. It works in the card's
 * own pixels (1080 wide), whatever size it's shown at, so the drawing lands in
 * the saved image exactly where it was made. Page scrolling is only blocked
 * while a tool is in hand.
 */
export default function InkLayer({ width, height, items, onAdd, tool, color, stamp = 'date', label }) {
  const canvasRef = useRef(null);
  const live = useRef(null);
  const last = useRef(null);
  const [draft, setDraft] = useState(null);
  const [words, setWords] = useState('');

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    drawInk(ctx, items);
  }, [items, width, height]);

  useEffect(() => setDraft(null), [tool]);

  const toCard = (ev) => {
    const r = canvasRef.current.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) * (width / r.width),
      y: (ev.clientY - r.top) * (height / r.height),
      left: ev.clientX - r.left,
      top: ev.clientY - r.top,
    };
  };

  /** How heavy the line is: a stylus says; for a finger or a mouse, slower is heavier. */
  const weight = (ev, p) => {
    if (ev.pointerType === 'pen' && ev.pressure > 0) return Math.min(1, ev.pressure);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = last.current;
    last.current = { t: now, x: p.x, y: p.y };
    const before = live.current && live.current.points.length ? live.current.points[live.current.points.length - 1][2] : 0.7;
    if (!prev) return before;
    const speed = Math.hypot(p.x - prev.x, p.y - prev.y) / Math.max(1, now - prev.t);
    const target = Math.max(0.15, Math.min(1, 1.15 - speed * 0.3));
    return before + (target - before) * 0.3;
  };

  const onPointerDown = (ev) => {
    if (!tool) return;
    const p = toCard(ev);
    ev.preventDefault();
    if (tool === 'text') {
      setDraft(p);
      setWords('');
      return;
    }
    if (tool === 'stamp') {
      onAdd({
        type: 'stamp',
        kind: stamp,
        label: stamp === 'date' ? stampDate() : 'ADMIT ONE',
        x: p.x,
        y: p.y,
        rot: (Math.random() - 0.5) * 0.18,
        color,
        seed: Math.floor(Math.random() * 1e9),
      });
      return;
    }
    canvasRef.current.setPointerCapture(ev.pointerId);
    last.current = null;
    live.current = { type: 'stroke', tool, color, size: TOOLS[tool].size, points: [[p.x, p.y, 0.7]] };
    drawStroke(canvasRef.current.getContext('2d'), live.current);
  };

  const onPointerMove = (ev) => {
    const s = live.current;
    if (!s) return;
    const native = ev.nativeEvent;
    const events = native.getCoalescedEvents ? native.getCoalescedEvents() : [native];
    const before = s.points.length;
    for (const e of events.length ? events : [native]) {
      const p = toCard(e);
      s.points.push([p.x, p.y, weight(e, p)]);
    }
    const ctx = canvasRef.current.getContext('2d');
    if (s.tool === 'pen') {
      drawStroke(ctx, s, before);
    } else {
      // A marker's wash and the rubber are drawn whole, so they don't build up.
      ctx.clearRect(0, 0, width, height);
      drawInk(ctx, items);
      drawStroke(ctx, s);
    }
  };

  const finish = () => {
    const s = live.current;
    live.current = null;
    if (s && s.points.length) onAdd(s);
  };

  const commit = () => {
    const text = words.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (draft && text) onAdd({ type: 'text', x: draft.x, y: draft.y, text, color, size: TOOLS.text.size });
    setDraft(null);
    setWords('');
  };

  return (
    <div className="ink" data-tool={tool || undefined}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="ink__canvas"
        role="img"
        aria-label={label}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
      />
      {draft && (
        <form
          className="ink__write"
          style={{ left: `${draft.left}px`, top: `${draft.top}px` }}
          onSubmit={(ev) => {
            ev.preventDefault();
            commit();
          }}
        >
          <input
            autoFocus
            maxLength={60}
            value={words}
            onChange={(ev) => setWords(ev.target.value)}
            onBlur={commit}
            onKeyDown={(ev) => ev.key === 'Escape' && setDraft(null)}
            placeholder="Write here"
            aria-label="Words to add to your card"
            style={{ color }}
          />
        </form>
      )}
    </div>
  );
}
