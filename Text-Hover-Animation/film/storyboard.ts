// The film as data. Change a time or a target here and reload the
// preview; re-render for a new video.
//
// Times are in seconds. Targets are named, not pixels, so they follow the
// real layout:
//   { word: "125k", fx: 0.5, fy: 0.55 }   a point inside a number's box (fractions of its width/height)
//   { board: [x, y] }                      px from the artboard's top-left (can be outside it)
//
// The cursor is the only thing the storyboard moves by hand. What the page
// does in response (which number is active, photos sliding in from the entry
// side and out to the exit side, captions and colours) is worked out from where
// the cursor is, with the page's own rules and timings from src/scene.ts.

export type WordName = 'plus' | '125k' | '10k' | '8x';

export type Target = { word: WordName; fx: number; fy: number } | { board: [number, number] };

export type Beat =
  | { at: number; cursor: Target; dur: number; ease?: string }
  | { at: number; camera: Target; zoom: number; dur: number; ease?: string };

export const storyboard: {
  duration: number;
  start: { cursor: Target; camera: Target; zoom: number };
  beats: Beat[];
} = {
  duration: 10,
  // Opening shot: the cursor is already resting on 10K, so it starts hovered
  start: { cursor: { word: '10k', fx: 0.55, fy: 0.6 }, camera: { board: [756, 491] }, zoom: 1.2 }, // 20% closer, held for the whole film

  beats: [
    // ── 125K, entering from its right: 10K's photo leaves left ───────────
    { at: 2.1, cursor: { word: '125k', fx: 0.55, fy: 0.55 }, dur: 0.75, ease: 'power2.inOut' },

    // ── 8x, sweeping across 10K on the way: it starts in and reverses ────
    { at: 3.8, cursor: { word: '8x', fx: 0.4, fy: 0.55 }, dur: 1, ease: 'power2.inOut' },

    // ── Back to 10K, entering from its right ─────────────────────────────
    { at: 5.6, cursor: { word: '10k', fx: 0.6, fy: 0.55 }, dur: 0.6, ease: 'power2.inOut' },

    // ── 125K once more, then leave the numbers: photo goes, 10K caption returns
    { at: 6.9, cursor: { word: '125k', fx: 0.45, fy: 0.55 }, dur: 0.7, ease: 'power2.inOut' },
    { at: 8.3, cursor: { board: [560, 820] }, dur: 0.8, ease: 'power2.inOut' },
  ],
};
