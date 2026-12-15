// Renders the film frame by frame: seek the timeline to the exact time of each
// frame, screenshot it, pipe the screenshots to ffmpeg. Time is never "played",
// so every frame is exact, at any fps or resolution.
//
// Usage (with `npm run dev` running):
//   node film/render.mjs [fps] [scale] [out.mp4]
//   node film/render.mjs 60 1 film/renders/text-hover-animation-1080p60.mp4   → 1920×1080
//   node film/render.mjs 60 2 film/renders/text-hover-animation-4k60.mp4      → 3840×2160
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import ffmpeg from "ffmpeg-static";
import { launch, connect } from "./cdp.mjs";

const [fpsArg, scaleArg, outArg] = process.argv.slice(2);
const fps = Number(fpsArg ?? 60);
const scale = Number(scaleArg ?? 1);
const out = outArg ?? "film/renders/text-hover-animation-1080p60.mp4";
const url = process.env.FILM_URL ?? "http://localhost:5174/film/?render";

mkdirSync(dirname(out), { recursive: true });
const { proc, page } = await launch(new URL("./.profile", import.meta.url).pathname, 9472);
const c = await connect(page.webSocketDebuggerUrl);

try {
  await c.send("Page.enable");
  await c.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: scale, mobile: false });
  await c.send("Page.navigate", { url });
  for (let i = 0; i < 300 && !(await c.evaluate("!!window.film").catch(() => false)); i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  const duration = await c.evaluate("window.film.duration");
  if (!duration) throw new Error(`the film did not load at ${url}`);
  const frames = Math.round(duration * fps);
  console.log(`rendering ${frames} frames (${duration} s at ${fps} fps, ${1920 * scale}×${1080 * scale}) → ${out}`);

  const enc = spawn(ffmpeg, [
    "-hide_banner", "-loglevel", "error", "-y",
    "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
    "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    out,
  ], { stdio: ["pipe", "inherit", "inherit"] });

  for (let i = 0; i < frames; i++) {
    await c.evaluate(`window.film.seek(${i / fps})`);
    const { data } = await c.send("Page.captureScreenshot", { format: "png" });
    if (!enc.stdin.write(Buffer.from(data, "base64"))) await new Promise((r) => enc.stdin.once("drain", r));
    if (i % 30 === 0) process.stdout.write(`\r${i}/${frames}`);
  }
  enc.stdin.end();
  await new Promise((r) => enc.on("close", r));
  console.log(`\rdone: ${out}`);
} finally {
  c.close();
  proc.kill();
}
