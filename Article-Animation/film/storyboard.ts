// The film as data. Change a time or a target here and reload the
// preview; re-render for a new video.
//
// Times are in seconds. Targets are named, not pixels, so they follow the
// real layout:
//   { row: 2, fx: 0.4 }        row 3, 40% of the way across the 686px row
//   { button: "parallax" }     centre of a toggle button
//   { stage: [x, y] }          px from the stage's top-left (can be outside it)
//
// The cursor is the only thing the storyboard moves by hand. What the page
// does in response (highlight, frame, cross-fade, frame growth, parallax,
// the toggle switching) is worked out from where the cursor is, with the
// site's own timings. A click on a toggle button switches the motion mode.

export type Target =
  | { row: number; fx: number }
  | { button: "default" | "parallax" }
  | { stage: [number, number] };

export type Beat =
  | { at: number; cursor: Target; dur: number; ease?: string }
  | { at: number; click: true }
  | { at: number; camera: Target; zoom: number; dur: number; ease?: string }
  | { at: number; caption: [string, string]; hold: number };

export const storyboard: {
  duration: number;
  start: { cursor: Target; camera: Target; zoom: number };
  beats: Beat[];
} = {
  duration: 17,
  start: { cursor: { stage: [-150, 30] }, camera: { stage: [461, 183] }, zoom: 1.18 },

  beats: [
    // ── Hover: walk down the list one row at a time ───────────────────────
    { at: 0, camera: { stage: [461, 183] }, zoom: 1.3, dur: 3.4, ease: "power1.inOut" },
    { at: 0.4, cursor: { row: 0, fx: 0.22 }, dur: 0.8, ease: "power2.inOut" },
    { at: 1.5, cursor: { row: 1, fx: 0.28 }, dur: 0.4, ease: "power2.inOut" },
    { at: 2.3, cursor: { row: 2, fx: 0.33 }, dur: 0.4, ease: "power2.inOut" },
    { at: 3.1, cursor: { row: 3, fx: 0.31 }, dur: 0.4, ease: "power2.inOut" },
    { at: 3.9, cursor: { row: 4, fx: 0.27 }, dur: 0.4, ease: "power2.inOut" },

    // ── Cross-fade: one quick sweep back up ──────────────────────────────
    { at: 4.7, cursor: { row: 1, fx: 0.25 }, dur: 0.5, ease: "power2.inOut" },

    // ── Switch to Parallax: pull out to show the toggle and click it ─────
    { at: 5.6, camera: { stage: [461, 230] }, zoom: 1, dur: 1, ease: "power3.inOut" },
    { at: 5.9, cursor: { button: "parallax" }, dur: 1, ease: "power2.inOut" },
    { at: 7.05, click: true },

    // ── Parallax: push in and move the pointer around the stage ──────────
    { at: 7.4, camera: { stage: [461, 183] }, zoom: 1.55, dur: 1.1, ease: "power3.inOut" },
    { at: 7.5, cursor: { row: 2, fx: 0.08 }, dur: 1, ease: "power2.inOut" },
    { at: 8.7, cursor: { row: 2, fx: 0.95 }, dur: 1.6, ease: "power1.inOut" },
    { at: 10.5, cursor: { stage: [800, 165] }, dur: 0.9, ease: "power2.inOut" },
    { at: 11.8, cursor: { row: 5, fx: 0.15 }, dur: 1, ease: "power2.inOut" },

    // ── Leave and pull back ──────────────────────────────────────────────
    { at: 13.2, cursor: { stage: [-120, 460] }, dur: 0.8, ease: "power2.in" },
    { at: 13.6, camera: { stage: [461, 183] }, zoom: 1.12, dur: 1.3, ease: "power3.inOut" },
  ],
};
