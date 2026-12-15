// Builds the film: one paused GSAP timeline for the cursor and camera, and the
// page's response worked out from the cursor path with the page's own rules.
//
// The page's rule (src/main.ts): the hovered number shows its photo and caption.
// On every change the old photo slides out toward the cursor and the new one
// slides in from the side the cursor came in. With nothing hovered there's no
// photo and the caption falls back to 10K. Timings and curve: src/scene.ts.
//
// The film opens with the cursor already resting on 10K (see storyboard.ts).
//
// Each property is evaluated the way GSAP's `overwrite: true` behaves on the
// live page: a new tween starts from wherever the property is at that moment.
// That keeps quick passes exact (e.g. sweeping across 10K: its photo starts in,
// then reverses), on any frame, in any order.
//
// Preview:  http://localhost:5174/film/            (plays, loops, scrubbable)
// Render:   http://localhost:5174/film/?render      (driven by film/render.mjs)

import gsap from 'gsap';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import {
  BLURRED,
  EASE_OUT,
  SHARP,
  SLIDE_DISTANCE,
  TIMING,
  captionFor,
  collectItems,
  readColors,
  sideOf,
  type Key,
} from '../src/scene';
import { storyboard, type Target } from './storyboard';

declare global {
  interface Window {
    film?: { timeline: gsap.core.Timeline; duration: number; seek(t: number): Promise<void> };
  }
}

const SAMPLE_HZ = 240; // how finely the cursor path is read

const $ = <T extends Element>(sel: string) => document.querySelector(sel) as T;
const screenEl = $<HTMLDivElement>('#screen');
const world = $<HTMLDivElement>('#world');
const board = $<HTMLElement>('.artboard');
const cursorEl = $<SVGSVGElement>('#cursor');
const isRender = new URLSearchParams(location.search).has('render');

const items = collectItems();
const plus = $<HTMLElement>('.word-plus');

await document.fonts.ready;
await Promise.all([...document.images].map((img) => img.decode().catch(() => undefined)));

// ── Measure the layout in world space (camera at rest) ────────────────────
type Rect = { left: number; top: number; width: number; height: number; right: number; bottom: number };
const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
};
const boardRect = rectOf(board);
const wordRects = new Map<string, Rect>([['plus', rectOf(plus)]]);
items.forEach((item) => wordRects.set(item.key, rectOf(item.word)));

function resolve(t: Target): { x: number; y: number } {
  if ('word' in t) {
    const r = wordRects.get(t.word)!;
    return { x: r.left + r.width * t.fx, y: r.top + r.height * t.fy };
  }
  return { x: boardRect.left + t.board[0], y: boardRect.top + t.board[1] };
}

const inside = (r: Rect, x: number, y: number) => x >= r.left && x < r.right && y >= r.top && y < r.bottom;

function numberAt(x: number, y: number): Key | null {
  for (const item of items.values()) if (inside(wordRects.get(item.key)!, x, y)) return item.key;
  return null;
}

// ── 1. The cursor path ───────────────────────────────────────────────────
const cur = { x: 0, y: 0 };
Object.assign(cur, resolve(storyboard.start.cursor));
const cursorTl = gsap.timeline({ paused: true });
cursorTl.set(cur, { x: cur.x, y: cur.y }, 0);
for (const b of storyboard.beats) {
  if ('cursor' in b) cursorTl.to(cur, { ...resolve(b.cursor), duration: b.dur, ease: b.ease ?? 'power2.inOut' }, b.at);
}
cursorTl.set({}, {}, storyboard.duration);

// ── 2. Read the path finely: when does the hovered number change? ────────
const startHovered = numberAt(cur.x, cur.y);
const changes: { t: number; from: Key | null; to: Key | null; x: number }[] = [];
{
  let active: Key | null = startHovered;
  const n = Math.ceil(storyboard.duration * SAMPLE_HZ) + 1;
  for (let k = 0; k < n; k++) {
    const t = k / SAMPLE_HZ;
    cursorTl.seek(t);
    const next = numberAt(cur.x, cur.y);
    if (next !== active) {
      changes.push({ t, from: active, to: next, x: cur.x });
      active = next;
    }
  }
  cursorTl.seek(0);
}

// ── 3. Property tracks: each new tween starts from the current value ─────
type Ease = (p: number) => number;
class Track {
  private segs: { t: number; from: number; to: number; dur: number; ease: Ease }[] = [];
  constructor(private initial: number) {}
  at(t: number): number {
    let s = null;
    for (const seg of this.segs) {
      if (seg.t > t) break;
      s = seg;
    }
    if (!s) return this.initial;
    const p = s.dur > 0 ? Math.min(1, (t - s.t) / s.dur) : 1;
    return s.from + (s.to - s.from) * s.ease(p);
  }
  to(t: number, to: number, dur: number, from = this.at(t)) {
    this.segs.push({ t, from, to, dur, ease: EASE_OUT as Ease });
  }
}

const blurPx = (filter: string) => parseFloat(filter.replace(/[^\d.]/g, ''));
const SHARP_PX = blurPx(SHARP);
const BLUR_PX = blurPx(BLURRED);

const colors = readColors();
const hexToRgb = (c: string) => {
  const m = c.match(/^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
  if (!m) throw new Error(`expected a hex colour, got "${c}"`);
  return m.slice(1).map((h) => parseInt(h, 16));
};
const IDLE = hexToRgb(colors.idle);
const ACTIVE = hexToRgb(colors.active);
const mixColor = (m: number) => `rgb(${IDLE.map((c, i) => Math.round(c + (ACTIVE[i] - c) * m)).join(', ')})`;

const tracks = new Map<Key, {
  photo: { opacity: Track; x: Track; blur: Track };
  word: Track; // 0 = idle colour, 1 = active colour
  caption: { opacity: Track; blur: Track };
}>();
items.forEach((item) => {
  const on = item.key === startHovered ? 1 : 0;
  const cap = item.key === captionFor(startHovered) ? 1 : 0;
  tracks.set(item.key, {
    photo: { opacity: new Track(on), x: new Track(0), blur: new Track(on ? SHARP_PX : BLUR_PX) },
    word: new Track(on),
    caption: { opacity: new Track(cap), blur: new Track(cap ? SHARP_PX : BLUR_PX) },
  });
});

for (const { t, from, to, x } of changes) {
  // Old number: photo slides out toward the cursor
  if (from) {
    const out = tracks.get(from)!;
    const outSide = sideOf(wordRects.get(from)!, x);
    out.photo.opacity.to(t, 0, TIMING.photo.out);
    out.photo.x.to(t, outSide * SLIDE_DISTANCE, TIMING.photo.out);
    out.photo.blur.to(t, BLUR_PX, TIMING.photo.out);
    out.word.to(t, 0, TIMING.word.out);
  }

  // New number: photo slides in from the side the cursor came in.
  // A fully hidden photo starts off to that side; one still leaving reverses from where it is.
  if (to) {
    const inn = tracks.get(to)!;
    const inSide = sideOf(wordRects.get(to)!, x);
    const hidden = inn.photo.opacity.at(t) < 0.01;
    inn.photo.opacity.to(t, 1, TIMING.photo.in);
    inn.photo.x.to(t, 0, TIMING.photo.in, hidden ? inSide * SLIDE_DISTANCE : undefined);
    inn.photo.blur.to(t, SHARP_PX, TIMING.photo.in, hidden ? BLUR_PX : undefined);
    inn.word.to(t, 1, TIMING.word.in);
  }

  // Captions crossfade; with nothing hovered the 10K caption shows
  const capOut = captionFor(from);
  const capIn = captionFor(to);
  if (capOut !== capIn) {
    const a = tracks.get(capOut)!.caption;
    const b = tracks.get(capIn)!.caption;
    a.opacity.to(t, 0, TIMING.caption.out);
    a.blur.to(t, BLUR_PX, TIMING.caption.out);
    b.opacity.to(t, 1, TIMING.caption.in);
    b.blur.to(t, SHARP_PX, TIMING.caption.in);
  }
}

// ── 4. One timeline: cursor and camera ───────────────────────────────────
const tl = gsap.timeline({ paused: true });
tl.add(cursorTl.paused(false), 0);

const cam = { ...resolve(storyboard.start.camera), z: storyboard.start.zoom };
for (const b of storyboard.beats) {
  if ('camera' in b) {
    const p = resolve(b.camera);
    tl.to(cam, { x: p.x, y: p.y, z: b.zoom, duration: b.dur, ease: b.ease ?? 'power3.inOut' }, b.at);
  }
}
tl.set({}, {}, storyboard.duration);
const DURATION = storyboard.duration;

// Every frame: the page's state, the cursor and the camera for this moment
function draw() {
  const t = Math.min(tl.time(), DURATION);
  items.forEach((item) => {
    const tr = tracks.get(item.key)!;
    item.photo.style.opacity = tr.photo.opacity.at(t).toFixed(4);
    item.photo.style.transform = `translateX(${tr.photo.x.at(t).toFixed(3)}px)`;
    item.photo.style.filter = `blur(${tr.photo.blur.at(t).toFixed(3)}px)`;
    item.word.style.color = mixColor(tr.word.at(t));
    item.caption.style.opacity = tr.caption.opacity.at(t).toFixed(4);
    item.caption.style.filter = `blur(${tr.caption.blur.at(t).toFixed(3)}px)`;
  });
  gsap.set(cursorEl, { x: cur.x - 3, y: cur.y - 2.5 });
  world.style.transform = `translate(${960 - cam.x * cam.z}px, ${540 - cam.y * cam.z}px) scale(${cam.z})`;
}
tl.eventCallback('onUpdate', draw);

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

window.film = {
  timeline: tl, // for probing from the console
  duration: DURATION,
  async seek(t: number) {
    tl.seek(t, false);
    draw();
    await nextFrame();
  },
};

// ── Preview: fit the 1920 × 1080 screen to the window, play and loop ─────
if (!isRender) {
  const fit = () => {
    const s = Math.min(innerWidth / 1920, (innerHeight - 64) / 1080);
    screenEl.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px, ${(innerHeight - 64 - 1080 * s) / 2}px) scale(${s})`;
  };
  fit();
  addEventListener('resize', fit);

  const hud = $<HTMLDivElement>('#hud');
  const play = $<HTMLButtonElement>('#play');
  const scrub = $<HTMLInputElement>('#scrub');
  const time = $<HTMLSpanElement>('#time');
  hud.hidden = false;

  let playing = true;
  gsap.ticker.add(() => {
    if (playing) {
      const next = tl.time() + gsap.ticker.deltaRatio(60) / 60;
      tl.seek(next >= DURATION ? 0 : next, false);
    }
    scrub.value = String(tl.time() / DURATION);
    time.textContent = `${tl.time().toFixed(2)} s`;
  });
  play.addEventListener('click', () => {
    playing = !playing;
    play.textContent = playing ? 'Pause' : 'Play';
  });
  scrub.addEventListener('input', () => {
    playing = false;
    play.textContent = 'Play';
    tl.seek(Number(scrub.value) * DURATION, false);
  });
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); play.click(); }
  });
}

tl.seek(0, false);
draw();
