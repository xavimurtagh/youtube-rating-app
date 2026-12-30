import scene from './scene.json';
import { CAMERA_FS, FLIP_VS, QUAD_VS, ROOM_FS, SCREEN_FS, SCREEN_VS, SPRITE_FS, SPRITE_VS } from './shaders';
import { project } from './project';
import { designs, drawSleeve, titleCard } from './sleeve';
import { createSound } from './sound';
import { DEFAULT_ROOM, ROOM_SLEEVES, VIEWS, channels, isPale, sleeveTitle } from '../../lib/room';

/**
 * Your room, painted: the pictures in `public/room/` (rendered once, in
 * Blender) with a live sky, a pet that likes attention, things that answer when
 * you tap them, and your favourites on the wall. No React in here: `Room.js`
 * creates one, tells it what changed, and destroys it.
 *
 * Positions are in picture units: x and y from 0 to 1 across the 16:9 render.
 */

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const between = (a, b) => a + Math.random() * (b - a);
const near = (x, y, z, k = 1) => ((x - z[0]) / z[2]) ** 2 + ((y - z[1]) / z[3]) ** 2 < k;

const { sprites, at: AT } = scene;
const PICTURES = '/room/';
const VIEW_ORDER = Object.keys(VIEWS);

/** Where the camera looks: across the picture, on wide and narrow screens, and at the wall. */
const FOCUS = 0.6;
const FOCUS_NARROW = 0.555;
const FOCUS_WALL = 0.86;

/** The sun: where it hangs, the horizon, how low it sinks, and how far it can be pulled sideways. */
const SUN = { x: 0.447, y: 0.4, horizon: 0.53, low: 0.62, left: 0.36, right: 0.49 };

/** One to ten, as notes that sound right in any order. */
const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21].map((s) => 262 * 2 ** (s / 12));

/** The sleeves' places on the wall: x, y and size (the first is the favourite). */
const WALL = [
  [0.865, 0.118, 0.08],
  [0.842, 0.274, 0.059],
  [0.908, 0.274, 0.059],
  [0.842, 0.392, 0.059],
  [0.908, 0.392, 0.059],
];

/** Tall things are shown a little smaller, so they clear the title. */
const SCALE = { guitar: 0.66, plant: 0.8 };

/** What each thing says when it's tapped, and the notes it plays. */
const ANSWERS = {
  guitar: ['strum', [196, 247, 294, 392]],
  ramen: ['slurp', [300, 520]],
  planet: ['hum', [220, 330]],
  camera: ['say cheese', [1800]],
  football: ['boing', [78, 54]],
  plant: ['rustle', []],
  controller: ['bip bop', [660, 880, 1320]],
  brushes: ['splat', [240]],
  books: ['shhh', []],
  cake: ['make a wish', [523, 659, 784]],
};

/** The laptop screen's corners, clockwise from the top left. */
const CORNERS = (() => {
  const n = scene.gu.length;
  const m = scene.gv.length;
  const p = (i, j) => [scene.grid[(j * n + i) * 2], scene.grid[(j * n + i) * 2 + 1]];
  return [p(0, m - 1), p(n - 1, m - 1), p(n - 1, 0), p(0, 0)];
})();
const SCREEN = {
  x0: Math.min(...CORNERS.map((c) => c[0])),
  x1: Math.max(...CORNERS.map((c) => c[0])),
  y0: Math.min(...CORNERS.map((c) => c[1])),
  y1: Math.max(...CORNERS.map((c) => c[1])),
};
const CENTRE = [(SCREEN.x0 + SCREEN.x1) / 2, (SCREEN.y0 + SCREEN.y1) / 2];

const images = new Map();
function loadImage(file) {
  if (!images.has(file)) {
    images.set(
      file,
      new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => {
          images.delete(file);
          reject(new Error(`The room's ${file} didn't load`));
        };
        i.src = PICTURES + file;
      })
    );
  }
  return images.get(file);
}

/** Compiles the programs and buffers; null where WebGL can't do it. */
function createPainter(canvas, detail) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
  if (!gl) return null;
  let width = detail;
  let height = (width * 9) / 16;

  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'Shader failed');
    return s;
  };
  const program = (vs, fs) => {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p');
    gl.bindAttribLocation(p, 1, 'u');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'Program failed');
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(p, i);
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };
  const texture = (source) => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    return x;
  };
  const buffer = (kind, data) => {
    const b = gl.createBuffer();
    gl.bindBuffer(kind, b);
    gl.bufferData(kind, data, gl.STATIC_DRAW);
    return b;
  };

  const room = program(QUAD_VS, ROOM_FS);
  const screen = program(SCREEN_VS, SCREEN_FS);
  const sprite = program(SPRITE_VS, SPRITE_FS);
  const camera = program(FLIP_VS, CAMERA_FS);

  const quad = buffer(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
  const points = [];
  const faces = [];
  const n = scene.gu.length;
  const m = scene.gv.length;
  scene.gv.forEach((v, j) =>
    scene.gu.forEach((u, i) => {
      const k = j * n + i;
      points.push(scene.grid[k * 2], scene.grid[k * 2 + 1], u, v);
      if (i < n - 1 && j < m - 1) faces.push(k, k + 1, k + n, k + 1, k + n + 1, k + n);
    })
  );
  const mesh = buffer(gl.ARRAY_BUFFER, new Float32Array(points));
  const index = buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces));

  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const blank = texture();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const target = texture();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);

  const textures = new Map();
  let film = blank;

  const bind = (unit, x) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, x);
  };
  const get = (file) => textures.get(file) || blank;
  const drawQuads = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(0);
    gl.disableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  };

  return {
    gl,
    has: (file) => textures.has(file),
    add(file, image) {
      if (!textures.has(file) && !gl.isContextLost()) {
        gl.activeTexture(gl.TEXTURE0);
        textures.set(file, texture(image));
      }
    },
    /** Draws `card` on the laptop; returns what was there, to put back. */
    setFilm(card) {
      gl.activeTexture(gl.TEXTURE0);
      const before = film;
      film = card instanceof HTMLCanvasElement ? texture(card) : card;
      return before;
    },
    drop: (x) => x !== blank && gl.deleteTexture(x),
    /** Paints a smaller picture, for devices that can't keep up. */
    resize(next) {
      width = next;
      height = (next * 9) / 16;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    },
    paint(f) {
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, width, height);
      let { u } = room;
      gl.useProgram(room.p);
      drawQuads();
      ['base', 'off', 'glow', 'mask'].forEach((name, i) => gl.uniform1i(u[name], i));
      bind(0, get('base.webp'));
      bind(1, get('night.webp'));
      bind(2, get('glow.jpg'));
      bind(3, get('mask.jpg'));
      gl.uniform1f(u.lamp, f.lamp);
      gl.uniform1f(u.t, f.t);
      gl.uniform1f(u.power, 0.45 * f.power * (1 + f.lamp * 0.5));
      gl.uniform1f(u.hor, SUN.horizon);
      gl.uniform1f(u.view, f.view);
      gl.uniform2f(u.sunp, f.sun[0], f.sun[1]);
      gl.uniform2f(u.lit, f.lit[0], f.lit[1]);
      gl.uniform3f(u.tint, 0.95, 0.82, 0.78);
      gl.uniform3f(u.wall, ...f.wall);
      gl.uniform3f(u.grade, ...f.grade);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      u = screen.u;
      gl.useProgram(screen.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      gl.uniform1i(u.film, 0);
      gl.uniform1i(u.base, 1);
      bind(1, get('base.webp'));
      bind(0, film);
      gl.uniform1f(u.stat, film === blank ? 1 : 0);
      gl.uniform1f(u.power, f.power);
      gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);

      drawQuads();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      u = sprite.u;
      gl.useProgram(sprite.p);
      gl.uniform1i(u.s, 0);
      for (const s of f.sprites) {
        if (s.alpha <= 0.01 || !textures.has(s.file)) continue;
        bind(0, get(s.file));
        gl.uniform4f(u.b, ...s.box);
        gl.uniform1f(u.lift, s.lift);
        gl.uniform1f(u.al, s.alpha);
        gl.uniform3f(u.mul, ...s.grade);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      u = camera.u;
      gl.useProgram(camera.p);
      gl.uniform1i(u.fbo, 0);
      gl.uniform1i(u.depth, 1);
      bind(0, target);
      bind(1, get('depth.jpg'));
      gl.uniform4f(u.fit, ...f.fit);
      gl.uniform2f(u.par, ...f.par);
      gl.uniform2f(u.zc, ...CENTRE);
      gl.uniform1f(u.zoom, f.zoom);
      gl.uniform1f(u.t, f.t % 1000);
      gl.uniform2f(u.px, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}

/** Warm light turns cool walls grey, so they're pushed a little to look like the swatch. */
function wallLight(hex) {
  const c = channels(hex);
  const k = clamp((c[2] - c[0]) * 3.2 + 0.35) * 0.9;
  return c.map((v, i) => v * 1.16 * mix(1, [0.8, 1.04, 1.42][i], k));
}

const GRADES = { rain: [0.7, 0.82, 0.98], snow: [0.92, 0.97, 1.1] };

/** Pictures needed before the first frame, and the evening's, which can follow. */
const dayFiles = (r) => [`${r.pet}0`, ...r.things.map((k) => `o_${k}`)].map((n) => `${n}.webp`);
const laterFiles = (r) => ['night', `${r.pet}1`, `${r.pet}2`, `${r.pet}0n`, `${r.pet}1n`, `${r.pet}2n`, ...r.things.map((k) => `o_${k}n`)].map((n) => `${n}.webp`);

export async function createStage(host, { room: firstRoom = DEFAULT_ROOM, picture, onPlay, onEvening, onReady, hint }) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sound = createSound();
  let room = firstRoom;
  let gone = false;

  // Canvases are made here, not in React: one that has lost its context can't be used again.
  const canvas = document.createElement('canvas');
  const over = document.createElement('canvas');
  canvas.className = 'room__paint';
  over.className = 'room__over';
  canvas.setAttribute('aria-hidden', 'true');
  over.setAttribute('aria-hidden', 'true');
  let ctx = over.getContext('2d');

  let painter = null;
  const wide = window.innerWidth * window.devicePixelRatio > 900;
  let detail = wide ? 1920 : 1280;
  try {
    painter = createPainter(canvas, detail);
  } catch (error) {
    console.error('Room:', error);
  }

  let still = null;
  const bring = (files) => Promise.all(files.map((f) => loadImage(f).then((image) => !gone && painter?.add(f, image))));

  // Fonts first: the sleeves are lettered on a canvas, which doesn't wait for them.
  const lettering = Promise.all(['40px Caprasimo', '40px "Gochi Hand"'].map((f) => document.fonts?.load?.(f))).catch(() => {});
  if (painter) await Promise.all([bring(['base.webp', 'glow.jpg', 'depth.jpg', 'mask.jpg', ...dayFiles(room)]), lettering]);
  else [still] = await Promise.all([loadImage('still.webp'), lettering]);

  // ---- state ----------------------------------------------------------------
  let now = 0;
  let last = 0;
  let W = 1;
  let H = 1;
  let fit = [0, 0, 1, 1];
  let narrow = false;
  let pan = 0;
  let panTo = 0;
  let glance = { x: 0, until: 0 }; // Where the camera looks for a moment, when something happens there.
  let par = [0, 0];
  let zoom = 1;
  let power = 1;
  let lamp = 0;
  let sun = { x: SUN.x, y: SUN.y, to: null };
  let evening = false;
  let grabbing = false;
  let stroking = false;
  let love = 0; // How stroked the pet feels, 0 to 1.
  let awake = 0; // Until when the pet stays up, having noticed something.
  let pose = { from: 0, to: 0, k: 1 };
  let touched = false;
  let flash = -9;
  let sleeves = [];
  let art = [];
  let arrived = { id: null, t: -9 };
  let nudged = { i: -1, t: -9 };
  let filmKey = null;
  let score = null; // The score being tried or just given, shown by the lights round the window.
  let lit = [0, 0]; // How much of the string is on, and how much that counts.
  const knocks = {};
  let motes = [];
  let words = [];
  const mouse = { x: 0.6, y: 0.4, sx: 0.5, sy: 0.5, in: false };
  let downAt = null;

  const dusk = () => {
    const k = clamp((sun.y - (SUN.horizon - 0.095)) / 0.14);
    return k * k * (3 - 2 * k);
  };
  const grade = () => (GRADES[room.view] || [1, 1, 1]).map((v) => mix(v, 1, lamp * 0.8));

  // ---- the camera -----------------------------------------------------------
  const pass = (x, y, d = 0.5) => {
    let u = x - par[0] * (d - 0.45);
    let v = y - par[1] * (d - 0.45);
    u = CENTRE[0] + (u - CENTRE[0]) * zoom;
    v = CENTRE[1] + (v - CENTRE[1]) * zoom;
    return [((u - fit[0]) / fit[2]) * W, ((v - fit[1]) / fit[3]) * H];
  };
  const unpass = (px, py) => [
    CENTRE[0] + (fit[0] + (px / W) * fit[2] - CENTRE[0]) / zoom,
    CENTRE[1] + (fit[1] + (py / H) * fit[3] - CENTRE[1]) / zoom,
  ];
  /** One picture-height, in CSS pixels. */
  const unit = () => (H / fit[3]) * zoom;

  const aim = (k) => {
    const focus = narrow ? FOCUS_NARROW : FOCUS;
    pan += ((glance.until > now ? glance.x - focus : panTo) - pan) * k;
    const w = fit[2];
    if (w < 0.95) {
      fit[0] = clamp(focus + pan - w / 2, 0.012, 0.988 - w);
      if (glance.until <= now) panTo = clamp(panTo, 0.012 + w / 2 - focus, 0.988 - w / 2 - focus);
    }
  };

  const lookAt = (x, seconds) => (glance = { x, until: now + seconds });

  function resize() {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const d = Math.min(window.devicePixelRatio || 1, 1.75);
    W = r.width;
    H = r.height;
    for (const k of [canvas, over]) {
      k.width = Math.round(W * d);
      k.height = Math.round(H * d);
    }
    const shape = W / H;
    const slack = 1.035;
    let w = 1 / slack;
    let h = 1 / slack;
    if (shape < 16 / 9) w = shape / (16 / 9) / slack;
    else h = 16 / 9 / shape / slack;
    narrow = shape < 1.15;
    fit = [(1 - w) / 2, (1 - h) * (W > 1100 ? 0.42 : 0.5), w, h];
    aim(1);
    if (calm || !running) draw(0);
  }

  // ---- what's on the desk ---------------------------------------------------
  const petBox = () => sprites[`${room.pet}0`];
  const petZone = () => {
    const b = petBox();
    return [b[0] + b[2] * 0.42, b[1] + b[3] * 0.48, b[2] * 0.36, b[3] * 0.36];
  };
  const thingBox = (name, i) => {
    const b = sprites[`o_${name}`];
    const s = SCALE[name] || 1;
    const [ax, ay] = AT.spot0;
    return [ax + (b[0] - ax) * s + spots[i][0] - ax, ay + (b[1] - ay) * s, b[2] * s, b[3] * s];
  };
  let spots = AT.spots;
  const thingAt = (x, y) =>
    room.things.findIndex((name, i) => {
      const b = thingBox(name, i);
      return x > b[0] + b[2] * 0.12 && x < b[0] + b[2] * 0.88 && y > b[1] && y < b[1] + b[3] * 0.9;
    });
  const sleeveAt = (x, y) => WALL.findIndex((r) => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[2] * 1.78);
  const onScreen = (x, y) => x > SCREEN.x0 && x < SCREEN.x1 && y > SCREEN.y0 && y < SCREEN.y1;
  const onSun = (x, y) =>
    x < 0.5 &&
    (Math.hypot((x - sun.x) * 1.78, y - sun.y) < 0.09 || (dusk() > 0.6 && Math.abs(x - sun.x) * 1.78 < 0.2 && y > 0.2 && y < SUN.low + 0.04));

  const say = (x, y, text, o = {}) => words.push({ x, y, text, t: now, life: o.life || 1.6, size: o.size || 0.045, rise: o.rise ?? 0.04 });

  function tapThing(i) {
    const name = room.things[i];
    const [word, notes] = ANSWERS[name];
    knocks[name] = now;
    notes.forEach((f, j) => sound.tone(f, f * 1.01, 0.5, 0.12, 'triangle', j * 0.07));
    if (name === 'plant' || name === 'books') sound.hiss(0.3, 0.08, 3200);
    if (name === 'camera' && !calm) flash = now;
    const b = thingBox(name, i);
    say(clamp(AT.spots[i][0], 0.08, 0.94), b[1] - 0.01, word, { size: 0.05, rise: 0.03, life: 1.3 });
  }

  function setSun(down) {
    sun.to = down ? SUN.low : SUN.y;
    if (calm) {
      sun.y = sun.to;
      sun.to = null;
      lamp = dusk();
    }
    sound.tone(down ? 420 : 260, down ? 210 : 520, 1.1, 0.08);
    wake();
  }

  // ---- drawing --------------------------------------------------------------
  function deskSprites() {
    const g = grade();
    const plain = [1, 1, 1];
    const out = [];
    room.things.forEach((name, i) => {
      const since = now - (knocks[name] ?? -9);
      const lift = since < 0.7 && !calm ? -Math.abs(Math.sin(since * 9)) * (name === 'football' ? 0.09 : 0.012) * (1 - since / 0.7) : 0;
      const box = thingBox(name, i);
      out.push({ file: `o_${name}.webp`, box, lift, alpha: 1, grade: g });
      out.push({ file: `o_${name}n.webp`, box, lift, alpha: lamp, grade: plain });
    });
    const breath = calm ? 0 : Math.sin(now * 1.6) * 0.0011;
    const pet = (n, alpha) => {
      const box = sprites[`${room.pet}${n}`];
      if (!box) return;
      out.push({ file: `${room.pet}${n}.webp`, box, lift: breath, alpha, grade: g });
      out.push({ file: `${room.pet}${n}n.webp`, box, lift: breath, alpha: alpha * lamp, grade: plain });
    };
    if (pose.k < 1) {
      pet(pose.from, pose.k < 0.5 ? 1 : 2 - 2 * pose.k);
      pet(pose.to, Math.min(1, pose.k * 2));
    } else pet(pose.to, 1);
    return out;
  }

  const paint = () =>
    painter.paint({
      lamp: painter.has('night.webp') ? lamp : 0,
      t: calm ? 40 : now + 40,
      power,
      view: VIEW_ORDER.indexOf(room.view),
      sun: [sun.x, sun.y],
      wall: wallLight(room.wall),
      grade: grade(),
      sprites: deskSprites(),
      lit,
      fit,
      par,
      zoom,
    });

  function drawWall() {
    const u = unit();
    const dark = isPale(room.wall);
    for (let i = 0; i < ROOM_SLEEVES; i++) {
      const place = WALL[i];
      const p = pass(place[0], place[1], 0.3);
      const s = (place[2] * u * 16) / 9;
      const one = sleeves[i];
      if (!one) {
        // A place waiting for a favourite.
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(58,28,20,.45)' : 'rgba(255,236,210,.55)';
        ctx.lineWidth = Math.max(1.2, s * 0.016);
        ctx.setLineDash([s * 0.07, s * 0.055]);
        ctx.strokeRect(p[0] + s * 0.03, p[1] + s * 0.03, s * 0.94, s * 0.94);
        ctx.restore();
        continue;
      }
      let k = 1;
      let turn = 0;
      const a = now - arrived.t;
      if (arrived.id === one.id && a < 1.1 && !calm) {
        k = 1 + 0.35 * (1 - ease(clamp(a / 0.5)));
        turn = 0.14 * Math.exp(-a * 3) * Math.sin(a * 12);
      }
      const b = now - nudged.t;
      if (nudged.i === i && b < 1 && !calm) turn = 0.09 * Math.exp(-b * 3.4) * Math.sin(b * 14);
      ctx.save();
      ctx.translate(p[0] + s / 2, p[1]);
      ctx.rotate(turn);
      ctx.scale(k, k);
      drawSleeve(ctx, -s / 2, 0, s, one.short, one.score, art[i]);
      ctx.fillStyle = lamp > 0.5 ? 'rgba(36,18,30,.2)' : 'rgba(190,70,40,.13)';
      ctx.fillRect(-s / 2, 0, s, s);
      ctx.restore();
    }
  }

  function drawMotes(dt) {
    const u = unit();
    motes = motes.filter((m) => now - m.t < m.life);
    for (const m of motes) {
      const a = now - m.t;
      m.y -= m.v * dt;
      ctx.save();
      if (m.kind === 'steam') {
        const p = pass(m.x + a * 0.006 + Math.sin(a + m.ph) * 0.004, m.y, 0.4);
        ctx.fillStyle = `rgba(210,196,232,${0.26 * (1 - a / m.life)})`;
        ctx.beginPath();
        ctx.arc(p[0], p[1], u * (m.r + a * 0.007), 0, TAU);
        ctx.fill();
      } else {
        const p = pass(m.x + Math.sin(a * 3 + m.ph) * 0.006, m.y, 0.6);
        const s = m.r * u * Math.min(1, a * 5);
        ctx.globalAlpha = 1 - a / m.life;
        ctx.fillStyle = '#ff8f86';
        ctx.translate(p[0], p[1]);
        ctx.rotate(Math.sin(a * 2 + m.ph) * 0.25);
        ctx.beginPath();
        ctx.moveTo(0, s * 0.9);
        ctx.bezierCurveTo(-s * 1.6, -s * 0.3, -s * 0.7, -s * 1.3, 0, -s * 0.4);
        ctx.bezierCurveTo(s * 0.7, -s * 1.3, s * 1.6, -s * 0.3, 0, s * 0.9);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function handwrite(text, x, y, size) {
    ctx.font = `${size}px "Gochi Hand", cursive`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.22;
    ctx.strokeStyle = '#1a0f18a8';
    const half = ctx.measureText(text).width / 2 + 8;
    const left = clamp(x, half, Math.max(half, W - half));
    ctx.strokeText(text, left, y);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(text, left, y);
    return left;
  }

  function drawWords() {
    words = words.filter((s) => now - s.t < s.life);
    for (const s of words) {
      const k = (now - s.t) / s.life;
      const p = pass(s.x, s.y - s.rise * k, 0.6);
      ctx.globalAlpha = clamp((1 - k) * 4);
      handwrite(s.text, p[0], p[1], Math.max(20, s.size * unit()));
      ctx.globalAlpha = 1;
    }
    if (touched || !hint || !painter || now < 2.4 || words.length || zoom > 1.01) return;
    const size = Math.max(20, unit() * 0.034);
    const p = pass(sun.x, sun.y - 0.135 + (calm ? 0 : Math.sin(now * 3) * 0.005), 0.6);
    ctx.globalAlpha = clamp((now - 2.4) * 2);
    const x = handwrite(hint, p[0], p[1], size);
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = size * 0.1;
    ctx.lineCap = 'round';
    ctx.save();
    ctx.translate(x, p[1]);
    ctx.beginPath();
    ctx.moveTo(size * 0.3, size * 0.45);
    ctx.quadraticCurveTo(size * 0.9, size * 0.9, size * 0.5, size * 1.5);
    ctx.moveTo(size * 0.18, size * 1.15);
    ctx.lineTo(size * 0.48, size * 1.55);
    ctx.lineTo(size * 0.86, size * 1.22);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function draw(dt) {
    if (painter) paint();
    const d = over.width / W;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!painter && still) ctx.drawImage(still, fit[0] * still.width, fit[1] * still.height, fit[2] * still.width, fit[3] * still.height, 0, 0, W, H);
    ctx.globalAlpha = clamp(1 - (zoom - 1) * 1.5);
    drawWall();
    ctx.globalAlpha = 1;
    drawMotes(dt);
    drawWords();
    if (now - flash < 0.35) {
      ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - (now - flash) / 0.35)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (picture) picture.style.transform = project(CORNERS.map((c) => pass(c[0], c[1], 0.55)));
  }

  function tick(dt) {
    if (sun.to != null && !grabbing) {
      sun.y += (sun.to - sun.y) * (1 - Math.exp(-dt * 1.9));
      if (Math.abs(sun.y - sun.to) < 0.002) sun.to = null;
    }
    const night = Math.max(dusk(), room.view === 'rain' ? 0.55 : 0);
    lamp += (night - lamp) * (1 - Math.exp(-dt * 11));
    const e = (sun.to ?? sun.y) > SUN.horizon - 0.02;
    if (e !== evening) {
      evening = e;
      onEvening?.(e);
    }

    // The window's lights follow the score, then go back to how they were. Nothing to see before evening's picture is here.
    const said = score != null && painter?.has('night.webp');
    if (said) lit[0] = calm || lit[1] < 0.02 ? score / 10 : lit[0] + (score / 10 - lit[0]) * (1 - Math.exp(-dt * 14));
    lit[1] += ((said ? 1 : 0) - lit[1]) * (1 - Math.exp(-dt * (said ? 12 : 2.2)));

    // The pet: asleep, up, or happy (a snail goes the other way, into its shell).
    love = Math.max(0, love - dt * (stroking ? 0.05 : 0.42));
    stroking = false;
    let n = love > 0.12 || awake > now ? 1 : 0;
    if (love > 0.45) n = room.pet === 'dog' && !calm ? 1 + (Math.floor(now * 7) % 2) : 2;
    if (room.pet === 'snail' && love > 0.12) n = love > 0.45 ? 1 : 2;
    if (n !== pose.to) pose = { from: pose.to, to: n, k: 0 };
    pose.k = Math.min(1, pose.k + dt * 9);
    sound.purr(room.pet === 'cat' ? love * 0.9 : 0);
    if (!calm) {
      if (love > 0.55 && room.pet !== 'snail' && Math.random() < dt * 2.4) {
        const b = petBox();
        motes.push({ kind: 'heart', x: b[0] + b[2] * 0.4 + between(-0.04, 0.04), y: b[1] + b[3] * 0.3 - 0.05, r: between(0.008, 0.013), v: 0.06, ph: between(0, 9), t: now, life: 1.7 });
      }
      const bowl = room.things.indexOf('ramen');
      if (bowl >= 0 && Math.random() < dt * 2.2) {
        const s = AT.spots[bowl];
        motes.push({ kind: 'steam', x: s[0] + between(-0.01, 0.01), y: s[1] - 0.085, r: 0.006, v: 0.035, ph: between(0, 9), t: now, life: 2.6 });
      }
    }

    // A little drift when nobody's pointing, and depth when they are.
    const dx = calm ? 0 : mouse.in ? (mouse.sx - 0.5) * 2 : Math.sin(now * 0.33) * 0.55;
    const dy = calm ? 0 : mouse.in ? (mouse.sy - 0.5) * 2 : Math.cos(now * 0.27) * 0.35;
    const k = 1 - Math.exp(-dt * 5);
    par = [par[0] + (-dx * 0.017 - par[0]) * k, par[1] + (-dy * 0.011 - par[1]) * k];
    aim(1 - Math.exp(-dt * 6));
  }

  // ---- the clock ------------------------------------------------------------
  let raf = 0;
  let running = false;
  let inView = true;
  let held = false; // The player is open over it, so there's nothing to see.
  let busyUntil = 0; // Full speed until then; half speed when nobody's touching it.
  let slow = 0;

  function frame(ms) {
    raf = requestAnimationFrame(frame);
    const gap = ms - last;
    if (ms > busyUntil && gap < 30) return;
    last = ms;
    const dt = Math.min(0.05, gap / 1000 || 0);
    now += dt;
    tick(dt);
    draw(dt);
    // Struggling: paint a smaller picture rather than a jerky one.
    if (painter && gap < 400 && ms > 3000) {
      slow = gap > 48 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45 && detail > 960) lighten();
    }
  }
  function run() {
    const should = inView && !held && !gone && !document.hidden;
    if (should === running) return;
    running = should;
    if (running) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else cancelAnimationFrame(raf);
  }
  const wake = () => {
    busyUntil = performance.now() + 4000;
  };

  function lighten() {
    slow = 0;
    detail = detail > 1280 ? 1280 : 960;
    painter.resize(detail);
  }

  // ---- hands ----------------------------------------------------------------
  const place = (e) => {
    const r = host.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    const [x, y] = unpass(px, py);
    return { x, y, sx: px / W, sy: py / H };
  };
  function onMove(e) {
    const p = place(e);
    const from = { ...mouse };
    Object.assign(mouse, p, { in: true });
    wake();
    if (grabbing) {
      sun.x = clamp(p.x, SUN.left, SUN.right);
      sun.y = clamp(p.y, SUN.horizon - 0.4, SUN.low);
      sun.to = null;
      return;
    }
    const zone = petZone();
    const onPet = near(p.x, p.y, zone);
    if (downAt && !downAt.pet && fit[2] < 0.95) {
      // On a phone, a sideways drag looks around the room.
      panTo -= (p.sx - from.sx) * fit[2];
      glance.until = 0;
      return;
    }
    host.style.cursor = onPet
      ? 'grab'
      : onScreen(p.x, p.y) || onSun(p.x, p.y) || thingAt(p.x, p.y) >= 0 || sleeves[sleeveAt(p.x, p.y)]
        ? 'pointer'
        : '';
    if (from.in && onPet) {
      love = clamp(love + Math.min(0.06, Math.hypot((p.x - from.x) * 1.78, p.y - from.y) * 1.6));
      stroking = true;
      if (love > 0.1) touched = true;
    }
  }
  function onDown(e) {
    const p = place(e);
    Object.assign(mouse, p, { in: true });
    wake();
    downAt = { x: e.clientX, y: e.clientY, pet: near(p.x, p.y, petZone()) };
    if (onSun(p.x, p.y) && !onScreen(p.x, p.y)) {
      grabbing = true;
      touched = true;
    }
    if (grabbing || downAt.pet) {
      try {
        host.setPointerCapture(e.pointerId);
      } catch {
        // The pointer has already gone.
      }
    }
  }
  function onUp(e) {
    if (!downAt) return;
    const far = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 9;
    downAt = null;
    if (e.pointerType === 'touch') setTimeout(() => (mouse.in = false), 900);
    if (grabbing) {
      grabbing = false;
      if (!far) setSun(dusk() < 0.5);
      return;
    }
    if (far) return;
    const { x, y } = mouse;
    const thing = thingAt(x, y);
    const sleeve = sleeveAt(x, y);
    touched = true;
    if (near(x, y, petZone())) love = clamp(love + 0.45);
    else if (thing >= 0) tapThing(thing);
    else if (sleeve >= 0 && sleeves[sleeve]) {
      nudged = { i: sleeve, t: now };
      sound.tone(330, 440, 0.3, 0.08, 'triangle');
    } else if (onScreen(x, y)) onPlay?.();
    if (calm) draw(0);
  }
  const onLeave = () => (mouse.in = false);
  const onCancel = () => {
    grabbing = false;
    downAt = null;
  };
  // Pulling the sun or stroking the pet mustn't scroll the page; anything else may.
  const onTouch = (e) => {
    if ((grabbing || downAt?.pet) && e.cancelable) e.preventDefault();
  };
  const onLost = (e) => {
    e.preventDefault();
    host.classList.remove('is-ready');
    api.destroy();
  };

  const listen = [
    [host, 'pointermove', onMove],
    [host, 'pointerdown', onDown],
    [host, 'pointerup', onUp],
    [host, 'pointerleave', onLeave],
    [host, 'pointercancel', onCancel],
    [host, 'touchmove', onTouch, { passive: false }],
    [canvas, 'webglcontextlost', onLost],
    [document, 'visibilitychange', run],
  ];
  listen.forEach(([el, type, fn, o]) => el.addEventListener(type, fn, o));
  const sizes = new ResizeObserver(resize);
  const seen = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    run();
  });

  const api = {
    /** False where there's no WebGL: a still, with the wall drawn on it. */
    painted: !!painter,
    /** New choices from the maker. */
    setRoom(next) {
      const same = next.pet === room.pet;
      const placed = next.things.findIndex((k, i) => room.things[i] !== k && !room.things.includes(k));
      if (placed >= 0) lookAt(AT.spots[placed][0], 2.2);
      else if (!same) lookAt(FOCUS_NARROW, 1);
      bring(dayFiles(next))
        .then(() => bring(laterFiles(next)))
        .then(() => !gone && !running && draw(0))
        .catch(() => {});
      room = next;
      if (!same) {
        love = 0;
        pose = { from: 0, to: 0, k: 1 };
        motes = [];
      }
      wake();
    },
    /** What's on the wall. `fresh` is the id just rated: it drops into place, and the pet looks up. */
    setSleeves(list, fresh) {
      sleeves = list.map((s) => ({ ...s, short: sleeveTitle(s.title) }));
      art = designs(sleeves.map((s) => s.short));
      if (fresh && list.some((s) => s.id === fresh)) {
        arrived = { id: fresh, t: now };
        sound.tone(160, 320, 0.25, 0.18, 'triangle');
        awake = now + 1.3;
        if (narrow) lookAt(FOCUS_WALL, 1.6);
      }
      wake();
    },
    /** The title card on the laptop, shown until its picture has loaded. */
    setFilm(video) {
      const key = video ? video.id : null;
      if (key === filmKey || !painter) return;
      filmKey = key;
      if (video) painter.drop(painter.setFilm(titleCard(sleeveTitle(video.title, 60))));
    },
    /** The score someone's considering, or has just given; null when there isn't one. */
    setScore(n) {
      if (n === score) return;
      score = n;
      if (n) sound.tone(NOTES[n - 1], NOTES[n - 1], 0.5, 0.09, 'triangle');
      wake();
    },
    setSun(down) {
      touched = true;
      setSun(down);
    },
    pet() {
      touched = true;
      love = 1;
      wake();
    },
    setSound: (on) => sound.set(on),
    /** The laptop screen's corners on the page, for lifting the picture off it. */
    corners() {
      const r = host.getBoundingClientRect();
      return CORNERS.map((c) => {
        const p = pass(c[0], c[1], 0.55);
        return [p[0] + r.left, p[1] + r.top];
      });
    },
    /** 0 to 1 as the picture leaves for the player: the room leans in and dims. */
    dim(k) {
      zoom = calm ? 1 : 1 + 0.16 * k;
      power = mix(1, 0.1, clamp(k * 2.2));
      held = k >= 1;
      wake();
      run();
    },
    /** The room as a 16:9 picture for a card, with a title on the laptop in place of any still. */
    portrait(video, note) {
      const k = document.createElement('canvas');
      k.width = 1920;
      k.height = 1080;
      const g = k.getContext('2d');
      const kept = { fit, par, W, H, zoom, power, ctx, spots, words, motes, lit, w: canvas.width, h: canvas.height };
      // Nudged in from the edge, because a card crops the sides.
      spots = [[0.17, AT.spots[0][1]], [0.272, AT.spots[1][1]], AT.spots[2]];
      fit = [0.004, 0.004, 0.992, 0.992];
      par = [0, 0];
      W = 1920;
      H = 1080;
      zoom = 1;
      power = 1;
      lit = [0, 0];
      if (painter) {
        const before = painter.setFilm(titleCard(sleeveTitle(video.title, 60), note));
        canvas.width = 1920;
        canvas.height = 1080;
        paint();
        g.drawImage(canvas, 0, 0);
        painter.drop(painter.setFilm(before));
      } else g.drawImage(still, 0, 0, 1920, 1080);
      ctx = g;
      drawWall();
      ({ fit, par, W, H, zoom, power, ctx, spots, words, motes, lit } = kept);
      canvas.width = kept.w;
      canvas.height = kept.h;
      draw(0);
      return k;
    },
    destroy() {
      if (gone) return;
      gone = true;
      running = false;
      cancelAnimationFrame(raf);
      listen.forEach(([el, type, fn, o]) => el.removeEventListener(type, fn, o));
      sizes.disconnect();
      seen.disconnect();
      sound.close();
      painter?.gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
      over.remove();
    },
  };

  if (painter) host.prepend(canvas);
  host.append(over);
  resize();
  sizes.observe(host);
  seen.observe(host);
  wake();
  run();
  tick(0);
  draw(0);
  onReady?.();
  if (painter) bring(laterFiles(room)).catch(() => {});
  return api;
}
