// The hover rules, shared by the live page (main.ts) and the film (film/main.ts),
// so the film moves exactly like the page.
import { gsap } from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(CustomEase);

export type Key = '125k' | '10k' | '8x';
export type Side = -1 | 1;

export interface Item {
  key: Key;
  word: HTMLElement;
  photo: HTMLElement;
  caption: HTMLElement;
}

// When no number is hovered, no photo shows and the caption falls back to 10K.
export const DEFAULT_CAPTION: Key = '10k';

// The caption shown for a hovered number (or none)
export const captionFor = (key: Key | null): Key => key ?? DEFAULT_CAPTION;

// Strong ease-out used everywhere: cubic-bezier(0.23, 1, 0.32, 1)
export const EASE_OUT = CustomEase.create('uiEaseOut', '0.23, 1, 0.32, 1');

// Seconds. Every exit is 30% faster than its entrance.
export const TIMING = {
  photo: { in: 0.7, out: 0.49 },
  word: { in: 0.6, out: 0.42 },
  caption: { in: 0.6, out: 0.42 },
};

export const SLIDE_DISTANCE = 32; // px
export const BLURRED = 'blur(4px)';
export const SHARP = 'blur(0px)';

export function readColors() {
  const root = getComputedStyle(document.documentElement);
  return {
    idle: root.getPropertyValue('--word').trim(),
    active: root.getPropertyValue('--word-active').trim(),
  };
}

export function collectItems(): Map<Key, Item> {
  const items = new Map<Key, Item>();
  document.querySelectorAll<HTMLElement>('.word[data-key]').forEach((word) => {
    const key = word.dataset.key as Key;
    const photo = word.querySelector<HTMLElement>('.photo');
    const caption = document.querySelector<HTMLElement>(`.caption[data-key="${key}"]`);
    if (!photo || !caption) throw new Error(`Missing photo or caption for "${key}"`);
    items.set(key, { key, word, photo, caption });
  });
  return items;
}

// -1 if x is left of the box's centre, 1 if right of it
export const sideOf = (box: { left: number; width: number }, x: number): Side =>
  x < box.left + box.width / 2 ? -1 : 1;

type Colors = ReturnType<typeof readColors>;
type Vars = gsap.TweenVars;

// Where a hidden photo starts before it slides in from `side`
export const photoStart = (side: Side, slide = SLIDE_DISTANCE): Vars => ({ x: side * slide, filter: BLURRED });

export function enterVars(colors: Colors): { photo: Vars; word: Vars; caption: Vars } {
  return {
    photo: { opacity: 1, x: 0, filter: SHARP, duration: TIMING.photo.in, ease: EASE_OUT },
    word: { color: colors.active, duration: TIMING.word.in, ease: EASE_OUT },
    caption: { opacity: 1, filter: SHARP, duration: TIMING.caption.in, ease: EASE_OUT },
  };
}

export function exitVars(colors: Colors, side: Side, slide = SLIDE_DISTANCE): { photo: Vars; word: Vars; caption: Vars } {
  return {
    photo: { opacity: 0, x: side * slide, filter: BLURRED, duration: TIMING.photo.out, ease: EASE_OUT },
    word: { color: colors.idle, duration: TIMING.word.out, ease: EASE_OUT },
    caption: { opacity: 0, filter: BLURRED, duration: TIMING.caption.out, ease: EASE_OUT },
  };
}

// An item at rest: `hovered` sets its photo and colour, `captioned` its caption
export function restVars(colors: Colors, hovered: boolean, captioned: boolean): { photo: Vars; word: Vars; caption: Vars } {
  return {
    photo: { opacity: hovered ? 1 : 0, x: 0, filter: hovered ? SHARP : BLURRED },
    word: { color: hovered ? colors.active : colors.idle },
    caption: { opacity: captioned ? 1 : 0, filter: captioned ? SHARP : BLURRED },
  };
}
