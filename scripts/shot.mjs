// Headless capture: starts Vite in-process, screenshots the page with
// headless Chrome, then shuts both down. Nothing is left running.
//
//   node scripts/shot.mjs <out.png> [width] [height] [query] [times]
//
// `times` is an optional comma list of seconds, e.g. "0,1,2.5". When given,
// the page runs on Playwright's fake clock (rAF included) and one PNG per time
// is saved as <out>-t<time>.png, with window.chaos printed for each frame.
import { createServer } from "vite";
import { chromium } from "playwright-core";

const [out = "shot.png", w = "1280", h = "720", query = "", times = ""] = process.argv.slice(2);

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls.local[0] + (query ? `?${query}` : "");

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));

  if (times) {
    // Paused fake clock: time moves only when runFor() says so, so page-load and
    // screenshot overhead never leak into sim time.
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await page.goto(url, { waitUntil: "networkidle" });
    // Fire the first frame, which just starts the sim clock.
    await page.clock.runFor(16);
    let now = 0;
    for (const t of times.split(",").map(Number)) {
      await page.clock.runFor(Math.max(0, Math.round(t * 1000 - now)));
      now = Math.round(t * 1000);
      const file = out.replace(/\.png$/, "") + `-t${t}.png`;
      await page.screenshot({ path: file });
      const c = await page.evaluate(
        () =>
          window.chaos && {
            method: window.chaos.method,
            t: window.chaos.t,
            sep: window.chaos.separation,
            driftMax: window.chaos.drift.max,
            fanWidth: window.chaos.fanWidth,
            growthRate: window.chaos.growthRate ?? "n/a",
          },
      );
      const num = (v) => (Math.abs(v) < 1e-3 && v !== 0 ? v.toExponential(2) : v.toFixed(4));
      const fmt = (o) => Object.entries(o ?? {}).map(([k, v]) => `${k}=${typeof v === "number" ? num(v) : v}`).join(" ");
      console.log(`saved ${file}  ${fmt(c)}`);
    }
  } else {
    await page.goto(url, { waitUntil: "networkidle" });
    // Let a couple of animation frames run.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.screenshot({ path: out });
    console.log(`saved ${out} from ${url}`);
  }

  if (errors.length) {
    console.error("page errors:\n" + errors.join("\n"));
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await server.close();
}
