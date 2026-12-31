import { useEffect } from 'react';
import { scoreWord } from '../lib/scores';
import { useScale } from './useScale';

/** How far down the wire each bulb hangs, in pixels: the curve drawn below. */
const SAG = Array.from({ length: 10 }, (_, i) => {
  const x = (i + 0.5) / 10;
  return Math.round(1 + 52 * x * (1 - x));
});

/**
 * The rating scale in the room: ten bulbs on a wire, lit up to the score you're
 * on, with what it means written by them. `value` is the one just given, and
 * `onShow` hears what's lit, so the lights round the window can follow.
 */
export function RoomKeys({ value = null, onRate, onShow, label }) {
  const { shown, group, scores } = useScale({ value, onChange: onRate, label, once: true });

  useEffect(() => {
    onShow?.(shown);
  }, [shown, onShow]);

  return (
    <div className="scale">
      <div className="keys" {...group}>
        {scores.map((props, i) => (
          <button key={i} {...props} className="keys__key" data-on={i < shown || undefined} data-at={i + 1 === shown || undefined} style={{ '--sag': `${SAG[i]}px`, '--i': i }}>
            <span className="keys__bulb">{i + 1}</span>
          </button>
        ))}
        <svg className="keys__wire" viewBox="0 0 100 15" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 1Q50 27 100 1" />
        </svg>
      </div>
      <p className="keys__say" data-on={shown != null || undefined} aria-hidden={shown != null}>
        {scoreWord(shown) || 'One is awful, ten is a favourite'}
      </p>
    </div>
  );
}
