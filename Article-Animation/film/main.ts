// Builds the film: one paused GSAP timeline that drives the real page.
//
// The cursor path comes from the storyboard. Everything else is derived from
// it with the site's own rules and timings: which row is hovered, whether the
// pointer is over the list or the stage, which toggle button is clicked, and
// the parallax target. Those become tweens on the same CSS variables the site
// uses (--active, --s, --px, --py), so the film moves exactly like the page.
//
// Preview:  http://localhost:5173/film/            (plays, loops, scrubbable)
// Render:   http://localhost:5173/film/?render      (driven by film/render.mjs)

import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import { storyboard, type Target } from "./storyboard";

gsap.registerPlugin(CustomEase);

// ── The site's timings and curves (styles.css) ───────────────────────────
const UI_EASE = CustomEase.create("ui", "M0,0 C0.23,1 0.32,1 1,1"); // --ease-out
const CSS_EASE_OUT = CustomEase.create("cssEaseOut", "M0,0 C0,0 0.58,1 1,1"); // CSS `ease-out`
const MOVE = 0.25; // highlight, frame step and frame growth
const FADE = 0.125; // --fade
const BUTTON = 0.15; // toggle button colours
const HOVER_SCALE = 1.02; // --hover-scale
const SAMPLE_HZ = 240; // how finely the cursor path is read

interface SiteAPI {
  projects: { title: string; desc: string; img: string }[];
  follow(current: number, target: number, dt: number): number;
  pointerTarget(rect: Rect, x: number, y: number): { x: number; y: number };
}

declare global {
  interface Window {
    ArticleAnimation: SiteAPI;
    film?: { timeline: gsap.core.Timeline; duration: number; seek(t: number): Promise<void> };
  }
}

type Rect = { left: number; top: number; width: number; height: number; right: number; bottom: number };
type Mode = "default" | "parallax";

const site = window.ArticleAnimation;
const $ = <T extends Element>(sel: string) => document.querySelector(sel) as T;
const screenEl = $<HTMLDivElement>("#screen");
const world = $<HTMLDivElement>("#world");
const stage = $<HTMLElement>("#stage");
const list = $<HTMLUListElement>("#list");
const frame = $<HTMLDivElement>("#frame");
const cursorEl = $<SVGSVGElement>("#cursor");
const captionsEl = $<HTMLDivElement>("#captions");
const imgs = [...frame.querySelectorAll("img")];
const rows = [...list.querySelectorAll<HTMLAnchorElement>(".row")];
const buttons = {
  default: $<HTMLButtonElement>('.motion-toggle [data-motion="default"]'),
  parallax: $<HTMLButtonElement>('.motion-toggle [data-motion="parallax"]'),
};
const isRender = new URLSearchParams(location.search).has("render");

await document.fonts.ready;
await Promise.all(imgs.map((img) => img.decode().catch(() => undefined)));

// ── Start state: the page as it loads, in Default mode ────────────────────
function buttonStyle(button: HTMLButtonElement, pressed: boolean) {
  button.setAttribute("aria-pressed", String(pressed));
  const cs = getComputedStyle(button);
  return { backgroundColor: cs.backgroundColor, color: cs.color, boxShadow: cs.boxShadow };
}
// Read both looks straight from styles.css, so the film can't drift from it
const PRESSED = buttonStyle(buttons.parallax, true);
const UNPRESSED = buttonStyle(buttons.parallax, false);
// Match how the browser blends the CSS transition:
// - "transparent" is rgba(0,0,0,0); tweened channel by channel it greys the white
//   halfway. The browser blends premultiplied, so use transparent *white*.
// - "none" grows from zero-size shadows (offsets, blur and spread all 0), not a fade.
if (UNPRESSED.backgroundColor === "rgba(0, 0, 0, 0)") UNPRESSED.backgroundColor = "rgba(255, 255, 255, 0)";
if (UNPRESSED.boxShadow === "none") {
  UNPRESSED.boxShadow = PRESSED.boxShadow
    .split(/,(?![^(]*\))/)
    .map(() => "rgba(0, 0, 0, 0) 0px 0px 0px 0px")
    .join(", ");
}
const HOVER_COLOR = "rgb(0, 0, 0)"; // .motion-toggle button:hover

stage.dataset.motion = "default";
buttonStyle(buttons.default, true);
imgs.forEach((img) => img.classList.remove("is-active", "is-leaving"));

// ── Measure the layout in world space (camera at rest) ────────────────────
const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
};
const stageRect = rectOf(stage);
const listRect = rectOf(list);
const rowRects = rows.map(rectOf);
const rowPitch = rowRects[1].top - rowRects[0].top; // 49 + 4
const buttonRects = { default: rectOf(buttons.default), parallax: rectOf(buttons.parallax) };

function resolve(t: Target): { x: number; y: number } {
  if ("row" in t) {
    const r = rowRects[t.row];
    return { x: r.left + r.width * t.fx, y: r.top + r.height / 2 };
  }
  if ("button" in t) {
    const r = buttonRects[t.button];
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return { x: stageRect.left + t.stage[0], y: stageRect.top + t.stage[1] };
}

const inside = (r: Rect, x: number, y: number) => x >= r.left && x < r.right && y >= r.top && y < r.bottom;

// Like the site's `pointerover`: the active row only changes when the pointer
// enters a row; the 4px gaps between rows keep the last one.
function rowAt(x: number, y: number): number | null {
  if (!inside(listRect, x, y)) return null;
  const i = Math.floor((y - rowRects[0].top) / rowPitch);
  if (i < 0 || i >= rows.length) return null;
  return inside(rowRects[i], x, y) ? i : null;
}

// ── 1. The cursor path ───────────────────────────────────────────────────
const cur = { x: 0, y: 0, press: 1 };
Object.assign(cur, resolve(storyboard.start.cursor));
const cursorTl = gsap.timeline({ paused: true });
cursorTl.set(cur, { x: cur.x, y: cur.y }, 0);
const clicks: number[] = [];
for (const b of storyboard.beats) {
  if ("cursor" in b) cursorTl.to(cur, { ...resolve(b.cursor), duration: b.dur, ease: b.ease ?? "power2.inOut" }, b.at);
  if ("click" in b) clicks.push(b.at);
}
cursorTl.set({}, {}, storyboard.duration);

// ── 2. Read the path finely and work out what the page does ──────────────
type Events = {
  active: { t: number; i: number }[];
  listHover: { t: number; on: boolean }[];
  button: { t: number; which: Mode; pressed: boolean; hovered: boolean }[];
  mode: { t: number; mode: Mode }[];
  px: Float32Array;
  py: Float32Array;
};

function derive(): Events {
  const n = Math.ceil(storyboard.duration * SAMPLE_HZ) + 1;
  const ev: Events = { active: [], listHover: [], button: [], mode: [], px: new Float32Array(n), py: new Float32Array(n) };
  let active = 0;
  let overList = false;
  let mode: Mode = "default";
  const btn = {
    default: { pressed: true, hovered: false },
    parallax: { pressed: false, hovered: false },
  };
  let px = 0, py = 0, tx = 0, ty = 0;
  const pending = [...clicks];
  const dt = 1 / SAMPLE_HZ;

  for (let k = 0; k < n; k++) {
    const t = k * dt;
    cursorTl.seek(t);
    const { x, y } = cur;

    const row = rowAt(x, y);
    if (row !== null && row !== active) ev.active.push({ t, i: (active = row) });

    const nowOverList = inside(listRect, x, y);
    if (nowOverList !== overList) ev.listHover.push({ t, on: (overList = nowOverList) });

    while (pending.length && pending[0] <= t + 1e-9) {
      pending.shift();
      for (const which of ["default", "parallax"] as Mode[]) {
        if (inside(buttonRects[which], x, y) && mode !== which) {
          mode = which;
          ev.mode.push({ t, mode });
          btn.default.pressed = mode === "default";
          btn.parallax.pressed = mode === "parallax";
          ev.button.push({ t, which: "default", ...btn.default }, { t, which: "parallax", ...btn.parallax });
        }
      }
    }
    for (const which of ["default", "parallax"] as Mode[]) {
      const h = inside(buttonRects[which], x, y);
      if (h !== btn[which].hovered) {
        btn[which].hovered = h;
        ev.button.push({ t, which, ...btn[which] });
      }
    }

    // Parallax target: the site updates it on pointermove inside the stage
    // (Parallax mode only) and resets it on leaving the stage or the mode.
    if (mode === "parallax" && inside(stageRect, x, y)) {
      const p = site.pointerTarget(stageRect, x, y);
      tx = p.x; ty = p.y;
    } else {
      tx = 0; ty = 0;
    }
    px = site.follow(px, tx, k === 0 ? 0 : dt);
    py = site.follow(py, ty, k === 0 ? 0 : dt);
    ev.px[k] = px;
    ev.py[k] = py;
  }
  cursorTl.seek(0);
  return ev;
}

const ev = derive();

// ── 3. One timeline for the whole film ───────────────────────────────────
const tl = gsap.timeline({ paused: true });
tl.add(cursorTl.paused(false), 0);

// Start state
tl.set(stage, { "--active": 0, "--px": 0, "--py": 0 }, 0);
tl.set(frame, { "--s": 1 }, 0);
imgs.forEach((img, i) => tl.set(img, { opacity: i === 0 ? 1 : 0, zIndex: i === 0 ? 2 : 0 }, 0));
tl.set(buttons.default, PRESSED, 0);
tl.set(buttons.parallax, UNPRESSED, 0);
tl.set(stage, { attr: { "data-motion": "default" } }, 0);
tl.set(cursorEl, { scale: 1 }, 0);

// Highlight and frame step: both read --active, like the site
for (const { t, i } of ev.active) {
  tl.to(stage, { "--active": i, duration: MOVE, ease: UI_EASE, immediateRender: false }, t);
}

// Cross-fade, mirroring the is-active / is-leaving classes: the new photo
// fades in on top; the previous one waits FADE, then fades out underneath;
// anything still leaving from before fades out straight away.
{
  let current = 0;
  const delayedOut = new Map<number, gsap.core.Tween>();
  for (const { t, i } of ev.active) {
    for (const [j, tween] of delayedOut) {
      if (tween.startTime() > t) tl.remove(tween); // the class change cancels a pending fade
      delayedOut.delete(j);
    }
    tl.set(imgs[i], { zIndex: 2 }, t);
    tl.to(imgs[i], { opacity: 1, duration: FADE, ease: CSS_EASE_OUT, immediateRender: false }, t);
    imgs.forEach((img, j) => {
      if (j === i) return;
      if (j === current) {
        tl.set(img, { zIndex: 1 }, t);
        tl.to(img, { opacity: 0, duration: FADE, ease: CSS_EASE_OUT, immediateRender: false }, t + FADE);
        delayedOut.set(j, tl.recent() as gsap.core.Tween);
      } else {
        tl.set(img, { zIndex: 0 }, t);
        tl.to(img, { opacity: 0, duration: FADE, ease: CSS_EASE_OUT, immediateRender: false }, t);
      }
    });
    current = i;
  }
}

// Frame grows 2% while the pointer is over the list; the photo cancels it
for (const { t, on } of ev.listHover) {
  tl.to(frame, { "--s": on ? HOVER_SCALE : 1, duration: MOVE, ease: UI_EASE, immediateRender: false }, t);
}

// Toggle: mode switch and the buttons' 150ms colour change
for (const { t, mode } of ev.mode) tl.set(stage, { attr: { "data-motion": mode } }, t);
for (const { t, which, pressed, hovered } of ev.button) {
  const look = pressed ? PRESSED : UNPRESSED;
  const color = pressed || hovered ? HOVER_COLOR : UNPRESSED.color;
  tl.set(buttons[which], { attr: { "aria-pressed": String(pressed) } }, t);
  tl.to(buttons[which], { ...look, color, duration: BUTTON, ease: CSS_EASE_OUT, immediateRender: false }, t);
}

// Click: a small press on the cursor so the click reads on video
for (const t of clicks) {
  tl.to(cursorEl, { scale: 0.86, duration: 0.07, ease: "power2.out", immediateRender: false }, t);
  tl.to(cursorEl, { scale: 1, duration: 0.2, ease: "power2.out", immediateRender: false }, t + 0.07);
}

// Camera
const cam = { ...resolve(storyboard.start.camera), z: storyboard.start.zoom };
for (const b of storyboard.beats) {
  if ("camera" in b) {
    const p = resolve(b.camera);
    tl.to(cam, { x: p.x, y: p.y, z: b.zoom, duration: b.dur, ease: b.ease ?? "power3.inOut" }, b.at);
  }
}

// Captions
for (const b of storyboard.beats) {
  if (!("caption" in b)) continue;
  const el = document.createElement("div");
  el.className = "caption";
  el.innerHTML = `<b></b><span></span>`;
  el.querySelector("b")!.textContent = b.caption[0];
  el.querySelector("span")!.textContent = b.caption[1];
  captionsEl.appendChild(el);
  tl.fromTo(el, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: "expo.out", immediateRender: false }, b.at);
  tl.to(el, { autoAlpha: 0, y: -6, duration: 0.25, ease: "power2.in", immediateRender: false }, b.at + b.hold);
}

tl.set({}, {}, storyboard.duration);
const DURATION = storyboard.duration;

// Every frame: camera, cursor and the parallax values for this moment
function draw() {
  const t = Math.min(tl.time(), DURATION);
  const k = Math.min(ev.px.length - 1, Math.round(t * SAMPLE_HZ));
  stage.style.setProperty("--px", ev.px[k].toFixed(4));
  stage.style.setProperty("--py", ev.py[k].toFixed(4));
  gsap.set(cursorEl, { x: cur.x - 3, y: cur.y - 2.5 });
  world.style.transform = `translate(${960 - cam.x * cam.z}px, ${540 - cam.y * cam.z}px) scale(${cam.z})`;
}
tl.eventCallback("onUpdate", draw);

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
  addEventListener("resize", fit);

  const hud = $<HTMLDivElement>("#hud");
  const play = $<HTMLButtonElement>("#play");
  const scrub = $<HTMLInputElement>("#scrub");
  const time = $<HTMLSpanElement>("#time");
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
  play.addEventListener("click", () => {
    playing = !playing;
    play.textContent = playing ? "Pause" : "Play";
  });
  scrub.addEventListener("input", () => {
    playing = false;
    play.textContent = "Play";
    tl.seek(Number(scrub.value) * DURATION, false);
  });
  addEventListener("keydown", (e) => {
    if (e.code === "Space") { e.preventDefault(); play.click(); }
  });
}

tl.seek(0, false);
draw();
