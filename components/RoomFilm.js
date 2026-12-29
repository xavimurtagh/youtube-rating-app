import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Player from './Player';
import { RoomKeys } from './RoomKeys';
import { PICTURE, project } from './room/project';
import { stillUrls } from '../lib/format';

const clamp = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const OUT = 900;
const BACK = 650;

/**
 * Pressing play: the picture leaves the laptop, comes flat, and gives way to
 * YouTube's own player, with nothing over it. Closing puts it back. `corners`
 * gives the laptop screen's corners on the page and `dim` tells the room how
 * far away the picture is (0 to 1); both can be missing.
 */
export default function RoomFilm({ video, corners, dim, onClose, onRate }) {
  const dialog = useRef(null);
  const screen = useRef(null);
  const picture = useRef(null);
  const shade = useRef(null);
  const trip = useRef({ k: 0, raf: 0 });
  const [phase, setPhase] = useState('opening'); // then 'open', then 'closing'
  const [ended, setEnded] = useState(false);

  const place = useCallback(
    (k) => {
      const box = screen.current?.getBoundingClientRect();
      if (!box) return;
      const to = [
        [box.left, box.top],
        [box.right, box.top],
        [box.right, box.bottom],
        [box.left, box.bottom],
      ];
      const from = corners?.() || to;
      const e = ease(k);
      const rise = Math.sin(e * Math.PI) * -0.05 * window.innerHeight;
      const at = from.map((p, i) => {
        const lag = clamp(e * 1.16 - (i > 1 ? 0.16 * (1 - e) : 0));
        return [mix(p[0], to[i][0], lag), mix(p[1], to[i][1], lag) + rise * (i < 2 ? 1 : 0.7)];
      });
      if (picture.current) picture.current.style.transform = project(at);
      if (shade.current) shade.current.style.opacity = e * 0.9;
      dialog.current?.style.setProperty('--open', clamp((e - 0.8) * 5));
      dim?.(e);
    },
    [corners, dim]
  );

  const travel = useCallback(
    (to, done) => {
      cancelAnimationFrame(trip.current.raf);
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let last = performance.now();
      const step = (ms) => {
        const gap = Math.min(60, Math.max(0, ms - last));
        last = ms;
        const t = trip.current;
        const by = calm ? 1 : gap / (to ? OUT : BACK);
        t.k = clamp(t.k + (to ? by : -by));
        place(t.k);
        if (t.k === to) done();
        else t.raf = requestAnimationFrame(step);
      };
      trip.current.raf = requestAnimationFrame(step);
    },
    [place]
  );

  useEffect(() => {
    const el = dialog.current;
    const root = document.documentElement;
    const bar = window.innerWidth - root.clientWidth;
    root.style.overflow = 'hidden';
    if (bar) root.style.paddingRight = `${bar}px`;
    el.showModal();
    travel(1, () => setPhase('open'));
    const { current: t } = trip;
    return () => {
      cancelAnimationFrame(t.raf);
      root.style.overflow = '';
      root.style.paddingRight = '';
      dim?.(0);
    };
    // Once, on the way in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = (then) => {
    if (phase === 'closing') return;
    setPhase('closing');
    travel(0, () => {
      onClose();
      then?.();
    });
  };

  const still = stillUrls(video.id, 'md')[0];

  return (
    <dialog
      ref={dialog}
      className="film"
      aria-label={video.title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="film__shade" ref={shade} />
      <div className="film__inner">
        <div className="film__screen" ref={screen} style={phase === 'open' ? { backgroundImage: `url(${still})` } : undefined}>
          {phase === 'open' && <Player id={video.id} title={video.title} onEnded={() => setEnded(true)} start />}
        </div>
        <div className="film__under">
          <p className="film__name">
            <strong>{ended ? 'How was it?' : video.title}</strong>
            {!ended && <span>{video.channel}</span>}
          </p>
          <RoomKeys label={`Rate ${video.title}`} onRate={(score) => close(() => onRate(score))} />
          <p className="film__links">
            <button type="button" onClick={() => close()} autoFocus>
              Back to the room
            </button>
            <Link href={`/watch/${video.id}`}>More about it</Link>
          </p>
        </div>
      </div>
      {/* Gone before the player starts: nothing may sit over it. */}
      {phase !== 'open' && <img ref={picture} className="film__picture" src={still} alt="" width={PICTURE.width} height={PICTURE.height} />}
    </dialog>
  );
}
