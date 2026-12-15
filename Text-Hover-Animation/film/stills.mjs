// Saves single frames of the film as PNGs, to check before a full render.
//
// Usage (with `npm run dev` running):
//   node film/stills.mjs [time …]
//   node film/stills.mjs 0 2.5 4.3 6 7.5 9.8   → film/renders/stills/t-0.00.png …
import { mkdirSync, writeFileSync } from "node:fs";
import { launch, connect } from "./cdp.mjs";

const times = process.argv.slice(2).map(Number);
if (!times.length) times.push(0, 2.5, 4.3, 6, 7.5, 9.8);
const url = process.env.FILM_URL ?? "http://localhost:5174/film/?render";
const dir = "film/renders/stills";

mkdirSync(dir, { recursive: true });
const { proc, page } = await launch(new URL("./.profile", import.meta.url).pathname, 9473);
const c = await connect(page.webSocketDebuggerUrl);

try {
  await c.send("Page.enable");
  await c.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await c.send("Page.navigate", { url });
  for (let i = 0; i < 300 && !(await c.evaluate("!!window.film").catch(() => false)); i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!(await c.evaluate("window.film.duration"))) throw new Error(`the film did not load at ${url}`);

  for (const t of times) {
    await c.evaluate(`window.film.seek(${t})`);
    const { data } = await c.send("Page.captureScreenshot", { format: "png" });
    const file = `${dir}/t-${t.toFixed(2)}.png`;
    writeFileSync(file, Buffer.from(data, "base64"));
    console.log(file);
  }
} finally {
  c.close();
  proc.kill();
}
