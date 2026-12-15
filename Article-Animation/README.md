# Article Animation

A list of seven projects with a photo beside it. Hover a project and a grey highlight slides to its row, the photo frame steps down to follow it and the project's photo fades in. While the pointer is over the list, the frame grows slightly from its centre and the photo inside stays the same size, so the frame reveals a little more of it.

Built from a 1512 × 982 Figma frame (MacBook Pro 14"), in plain HTML, CSS and JavaScript. No libraries. The demo film is TypeScript and [GSAP](https://gsap.com), rendered frame by frame in headless Chrome.

## Run it

The page needs no build step and no install. Either open `index.html` in a browser, or serve the folder:

```sh
node server.mjs
```

then visit http://localhost:5173/.

For the film, install once and use Vite, which serves both the page and the film:

```sh
npm install
npm run dev
```

The page is at http://localhost:5173/ and the film preview at http://localhost:5173/film/.

## How to use it

- **Hover a project** to move the highlight to it and show its photo. The first project is shown when the page loads.
- **Tab through the list** with the keyboard; focus works the same as hover.
- **Default / Parallax pill** (bottom centre) switches how the photo moves. The choice is remembered when you reload.

## How the motion works

Every move uses the same ease-out curve, `cubic-bezier(0.23, 1, 0.32, 1)`, so the highlight and the photo start and stop together.

| What moves | How far | Duration |
| --- | --- | --- |
| Highlight | 53px per row (49px row + 4px gap) | 250ms |
| Photo frame | 25.33px per row, the stagger of the Figma rectangles | 250ms |
| Frame size on list hover | Scale 1 → 1.02 from the centre | 250ms |
| New photo fades in | Opacity 0 → 1, on top of the old one | 125ms |
| Old photo fades out | Opacity 1 → 0, after the new one is in | 125ms, delayed 125ms |

**Cross-fade.** The old photo stays solid under the new one until the new one is fully in, so the grey frame never shows through. The whole swap takes 250ms.

**Frame grows, photo doesn't.** The photo is drawn 2% larger than the frame and cropped by it. When the frame scales up to 1.02, the photo scales by 1 / 1.02 over the same 250ms, so on screen it doesn't change.

**Parallax (mouse-follow).** In the Parallax version the photo drifts against the pointer while it's over the stage: up to 14px sideways and 10px up or down. The pointer's place across the stage (−1 to 1 each way) is the target, and the photo eases towards it with a 0.12s time constant, so it glides rather than sticking to the mouse. Leaving the stage eases it back to the centre. The photo is drawn 16px wider and 12px taller on each side, so its edges never show.

## Layout

All sizes are fixed in pixels, taken straight from the Figma frame. On bigger screens the composition stays 922 × 367 and sits in the centre.

| Part | Figma value |
| --- | --- |
| Row | 686 wide, 49 high, 12px radius, 4px apart |
| Row padding | 16 top and bottom, 20 left, 120 right |
| Row gap | 40 between title and description |
| Text | Inter 14px; title semibold, description regular and 374px wide with an ellipsis |
| Highlight | `#f0f0f0` |
| Photo | 320 × 198, 12px radius, 602px from the left of the list |

Below 980px the photo moves above the list and the description shares the row width. Below 480px only the titles show.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The page markup |
| `styles.css` | All layout and motion styles |
| `app.js` | Builds the rows and photos, hover, cross-fade, toggle and parallax |
| `images/` | The seven photos (`project-1.jpg` … `project-7.jpg`) |
| `server.mjs` | A small static server for the page alone, no dependencies |
| `film/` | The demo film (see below) |
| `.claude/launch.json` | Starts `npm run dev` from the Claude desktop app |

The titles, descriptions and photos are the `projects` list at the top of `app.js`. The timings are CSS variables at the top of `styles.css`: `--fade`, `--hover-scale`, `--plx-x` and `--plx-y`. The parallax glide is `PARALLAX_TAU` in `app.js`.

## The film

A 17-second demo, 1920 × 1080 at 60fps: the cursor walks down the list, sweeps back up to show the cross-fade, clicks **Parallax**, then moves around the stage while the camera pushes in. The finished render is [`film/renders/article-animation-1080p60.mp4`](film/renders/article-animation-1080p60.mp4).

The film shows the real page, not a copy. It loads the site's own `styles.css` and `app.js`, turns off CSS transitions, and drives the same CSS variables (`--active`, `--s`, `--px`, `--py`) from one GSAP timeline with the site's exact durations and curves. Because the timeline can seek to any time, every frame is exact.

| File | What it is |
| --- | --- |
| `film/storyboard.ts` | **The film as data**: cursor moves, clicks and camera moves, with named targets like `{ row: 2, fx: 0.4 }` |
| `film/main.ts` | Reads the cursor path finely and works out what the page does (hovered row, list hover, toggle clicks, parallax), then builds the timeline |
| `film/film.css` | The 1920 × 1080 screen, camera layer and cursor (captions are supported but the film has none) |
| `film/render.mjs` | Opens the film in headless Chrome, seeks one frame at a time, screenshots and pipes to ffmpeg |
| `film/cdp.mjs` | Minimal Chrome DevTools Protocol helper |

**Edit it.** Change a time or target in `film/storyboard.ts` and reload the preview. Only the cursor is moved by hand; the page's response comes from the site's own rules.

**Render it.** With `npm run dev` running, in a second terminal:

```sh
node film/render.mjs 60 1 film/renders/article-animation-1080p60.mp4   # 1920 × 1080
node film/render.mjs 60 2 film/renders/article-animation-4k60.mp4      # 3840 × 2160
```

The 1080p60 render takes about 3 minutes. It needs Google Chrome installed; set `CHROME` to use another path. `npm run typecheck` checks the TypeScript.

## Notes

- With "reduce motion" turned on in the system settings, the highlight and photo change instantly.
- The project titles and descriptions are placeholders.
- The photos are reference images saved from Savee and belong to their creators.
