import { useRef, useState } from 'react';
import { SCORES, scoreWord } from '../lib/scores';

/** A finger that ends up this far above or below the scale has changed its mind. */
const AWAY = 60;

/**
 * Choosing a score, whatever the scale looks like (see RatingStrip and
 * RoomKeys). Tap or click one, or slide a finger along and let go. Keyboard:
 * arrows step, Home/End jump, 1–9 and 0 (for 10) set directly. With `once`, for
 * places where a rating moves things on, arrows only move along and Enter,
 * Space or a number sets the score.
 *
 * `shown` is the score to light up: the one being considered, or the one given.
 */
export function useScale({ value = null, onChange, label, once = false }) {
  const [trying, setTrying] = useState(null);
  const group = useRef(null);
  const lifted = useRef(-Infinity); // When a finger last chose, so its click isn't a second go.

  const under = (e) => {
    const r = group.current.getBoundingClientRect();
    return Math.min(10, Math.max(1, Math.ceil(((e.clientX - r.left) / r.width) * 10)));
  };
  const set = (n) => {
    setTrying(null);
    onChange?.(n);
  };

  const onKeyDown = (e) => {
    const current = once ? Number(document.activeElement?.dataset?.n) || 0 : value || 0;
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(10, current + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(1, current - 1);
    else if (e.key === 'Home') next = 1;
    else if (e.key === 'End') next = 10;
    else if (/^[0-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) next = e.key === '0' ? 10 : Number(e.key);
    if (next == null) return;
    e.preventDefault();
    if (!once || /^[0-9]$/.test(e.key)) set(next);
    group.current?.querySelector(`[data-n="${next}"]`)?.focus();
  };

  return {
    trying,
    shown: trying ?? value ?? null,
    group: {
      ref: group,
      role: 'radiogroup',
      'aria-label': label,
      onKeyDown,
      onPointerDown: (e) => {
        if (e.pointerType === 'mouse' || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setTrying(under(e));
      },
      onPointerMove: (e) => {
        // A mouse hovers; a finger only counts while it's down.
        if (e.isPrimary && (e.pointerType === 'mouse' || e.currentTarget.hasPointerCapture(e.pointerId))) setTrying(under(e));
      },
      onPointerUp: (e) => {
        if (e.pointerType === 'mouse' || !e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const r = e.currentTarget.getBoundingClientRect();
        lifted.current = e.timeStamp;
        if (e.clientY < r.top - AWAY || e.clientY > r.bottom + AWAY) setTrying(null);
        else set(under(e));
      },
      // The page scrolled instead.
      onPointerCancel: () => setTrying(null),
      onPointerLeave: (e) => e.pointerType === 'mouse' && setTrying(null),
      onClick: (e) => {
        const n = Number(e.target.closest('[data-n]')?.dataset.n);
        if (n && e.timeStamp - lifted.current > 400) set(n);
      },
    },
    scores: SCORES.map((n) => ({
      type: 'button',
      role: 'radio',
      'data-n': n,
      'aria-checked': value === n,
      'aria-label': `${n} out of 10: ${scoreWord(n)}`,
      tabIndex: (value ? value === n : n === 1) ? 0 : -1,
      onFocus: once ? (e) => e.currentTarget.matches(':focus-visible') && setTrying(n) : undefined,
      onBlur: once ? () => setTrying(null) : undefined,
    })),
  };
}
