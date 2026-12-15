# Playaround

Small interaction and motion experiments. Most start from a Figma frame (1512 × 982, MacBook Pro 14"), get built as a live page, and end with a short demo film rendered frame by frame.

Each experiment lives in its own folder and runs on its own. Nothing is shared between folders, so one can change or break without touching the rest.

## Experiments

| Folder | What it is | Built with | Port | Demo |
| --- | --- | --- | --- | --- |
| [`Article-Animation`](Article-Animation) | A project list where a highlight slides to the hovered row and the photo beside it steps down, cross-fades, and drifts with the pointer in a parallax mode | HTML, CSS, JS; film in TS + GSAP | 5173 | [1080p](Article-Animation/film/renders/article-animation-1080p60.mp4) · [4K](Article-Animation/film/renders/article-animation-4k60.mp4) |
| [`Text-Hover-Animation`](Text-Hover-Animation) | Big numbers (+ 125K 10K 8x). Hovering one reveals its photo, which slides in from the side the cursor enters and out the side it leaves, and swaps the caption below | TS + GSAP | 5174 | [1080p](Text-Hover-Animation/film/renders/text-hover-animation-1080p60.mp4) · [4K](Text-Hover-Animation/film/renders/text-hover-animation-4k60.mp4) |

## Run an experiment

```sh
cd Text-Hover-Animation
npm install
npm run dev
```

The page opens at `http://localhost:<port>/` and the film preview at `http://localhost:<port>/film/`. Each experiment has its own port, so several can run at once.

## Render a film

With `npm run dev` running, in a second terminal in the same folder:

```sh
node film/render.mjs 60 1 film/renders/<name>-1080p60.mp4   # 1920 × 1080
node film/render.mjs 60 2 film/renders/<name>-4k60.mp4      # 3840 × 2160
```

The renderer opens the film in headless Chrome, seeks it one frame at a time and pipes the screenshots to ffmpeg, so every frame is exact however slow the machine is. It needs Google Chrome installed; set `CHROME` to use another path.

The film always shows the real page, not a copy. To change what happens in it, edit `film/storyboard.ts` (cursor moves, timings, camera) and reload the preview.

## Adding an experiment

1. **Make a folder** at the top level, named in Title-Case with hyphens, like `Image-Bounce-Stagger`.
2. **Keep it self-contained.** It gets its own `package.json`, assets and `.gitignore` entries. Don't import from another experiment's folder; copy what you need.
3. **Pick the next free port** (the next one is 5175) and set it in the `dev` script with `--strictPort`, so it fails loudly instead of quietly taking another experiment's port.
4. **Copy `film/` from an existing experiment** if it needs a demo. `cdp.mjs` and `render.mjs` work as they are; change the default URL and output name in `render.mjs`, then write a new `storyboard.ts` and `main.ts`.
5. **Name renders** `<folder-name-lowercase>-1080p60.mp4` and `-4k60.mp4`, in `film/renders/`.
6. **Add a row** to the table above.

Don't commit `node_modules/`, `dist/` or `film/.profile/` (Chrome's scratch profile). The root `.gitignore` already covers them.

## Notes

- Photos are reference images from Savee and belong to their creators. They're here for prototyping only.
- Films bundle their fonts with `@fontsource`, so a render looks the same with or without a network. (Article-Animation's page still loads Inter from Google Fonts.)
