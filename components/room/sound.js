/** The room's sounds, all made here and none until someone turns them on. */
export function createSound() {
  let ctx = null;
  let on = false;
  let master;
  let purr;
  let air;

  const noise = (brown) => {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    let l = 0;
    for (let i = 0; i < d.length; i++) {
      const x = Math.random() * 2 - 1;
      if (brown) {
        l = (l + 0.02 * x) / 1.02;
        d[i] = l * 3.5;
      } else d[i] = x;
    }
    return b;
  };

  const start = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);

    const n = ctx.createBufferSource();
    n.buffer = noise(true);
    n.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 260;
    const throb = ctx.createGain();
    throb.gain.value = 0.5;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 24;
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    o.connect(depth).connect(throb.gain);
    purr = ctx.createGain();
    purr.gain.value = 0;
    n.connect(low).connect(throb).connect(purr).connect(master);
    n.start();
    o.start();

    const a = ctx.createBufferSource();
    a.buffer = noise(true);
    a.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    air = ctx.createGain();
    air.gain.value = 0;
    a.connect(f).connect(air).connect(master);
    a.start();
  };

  return {
    set(next) {
      on = next;
      if (on && !ctx) start();
      if (!ctx) return;
      ctx.resume();
      air.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.4);
    },
    purr(level) {
      if (ctx) purr.gain.setTargetAtTime(on ? level : 0, ctx.currentTime, 0.12);
    },
    tone(from, to, length, volume = 0.2, type = 'sine', wait = 0) {
      if (!on || !ctx) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const q = ctx.currentTime + wait;
      o.type = type;
      o.frequency.setValueAtTime(from, q);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, to), q + length);
      g.gain.setValueAtTime(0, q);
      g.gain.linearRampToValueAtTime(volume, q + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, q + length);
      o.connect(g).connect(master);
      o.start(q);
      o.stop(q + length + 0.05);
    },
    hiss(length, volume = 0.12, pitch = 2400) {
      if (!on || !ctx) return;
      const n = ctx.createBufferSource();
      n.buffer = noise(false);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = pitch;
      f.Q.value = 0.6;
      const g = ctx.createGain();
      const q = ctx.currentTime;
      g.gain.setValueAtTime(volume, q);
      g.gain.exponentialRampToValueAtTime(0.0008, q + length);
      n.connect(f).connect(g).connect(master);
      n.start();
      n.stop(q + length);
    },
    close() {
      if (ctx) ctx.close().catch(() => {});
      ctx = null;
    },
  };
}
