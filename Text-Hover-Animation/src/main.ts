// The live page: wires the shared hover rules in scene.ts to the mouse.
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import { gsap } from 'gsap';
import {
  captionFor,
  collectItems,
  enterVars,
  exitVars,
  photoStart,
  readColors,
  restVars,
  sideOf,
  type Item,
  type Key,
  type Side,
} from './scene';

// Fit the 1512 × 982 artboard inside the viewport (never larger than its design size)
const ARTBOARD = { width: 1512, height: 982 };
const fit = () => {
  const scale = Math.min(1, innerWidth / ARTBOARD.width, innerHeight / ARTBOARD.height);
  document.documentElement.style.setProperty('--fit', String(scale));
};
fit();
addEventListener('resize', fit);

const colors = readColors();
const items = collectItems();
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const slide = () => (reduceMotion.matches ? 0 : undefined);

function showPhoto(item: Item, fromSide: Side) {
  // A fully hidden photo starts off to the entry side; one still fading out reverses from where it is.
  if (Number(gsap.getProperty(item.photo, 'opacity')) < 0.01) {
    gsap.set(item.photo, photoStart(fromSide, slide()));
  }
  const v = enterVars(colors);
  gsap.to(item.photo, { ...v.photo, overwrite: true });
  gsap.to(item.word, { ...v.word, overwrite: true });
}

function hidePhoto(item: Item, toSide: Side) {
  const v = exitVars(colors, toSide, slide());
  gsap.to(item.photo, { ...v.photo, overwrite: true });
  gsap.to(item.word, { ...v.word, overwrite: true });
}

const showCaption = (item: Item) => gsap.to(item.caption, { ...enterVars(colors).caption, overwrite: true });
const hideCaption = (item: Item) => gsap.to(item.caption, { ...exitVars(colors, 1).caption, overwrite: true });

// The hovered number, or null when the cursor isn't on one
let hovered: Key | null = null;

function setHovered(next: Key | null, pointerX: number) {
  if (next === hovered) return;
  const prev = hovered;
  // The old photo leaves toward the cursor; the new one enters from the side the cursor came in.
  if (prev) hidePhoto(items.get(prev)!, sideOf(items.get(prev)!.word.getBoundingClientRect(), pointerX));
  if (next) showPhoto(items.get(next)!, sideOf(items.get(next)!.word.getBoundingClientRect(), pointerX));
  // Captions crossfade; with nothing hovered the 10K caption shows.
  if (captionFor(prev) !== captionFor(next)) {
    hideCaption(items.get(captionFor(prev))!);
    showCaption(items.get(captionFor(next))!);
  }
  hovered = next;
}

// Start: no photo, 10K caption
items.forEach((item) => {
  const v = restVars(colors, false, item.key === captionFor(null));
  gsap.set(item.photo, v.photo);
  gsap.set(item.word, v.word);
  gsap.set(item.caption, v.caption);
});

items.forEach((item) => {
  item.word.addEventListener('mouseenter', (event) => setHovered(item.key, event.clientX));

  item.word.addEventListener('mouseleave', (event) => {
    // Moving straight onto another number: its mouseenter handles the switch.
    const target = event.relatedTarget as Element | null;
    if (target?.closest('.word[data-key]')) return;
    setHovered(null, event.clientX);
  });
});
