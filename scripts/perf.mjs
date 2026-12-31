// Frame-cost check, headless, on the REAL clock (a fake clock rounds
// performance.now to whole ms). One page runs in real time; when sim time
// reaches each target it records window.chaos.frameMs (CPU ms per frame for
// stepping + drawing) over the next 240 frames.
//   node scripts/perf.mjs [width] [height] [times]
// e.g. node scripts/perf.mjs 1920 1080 0,9,14   (takes about as long as the last time)
import { createServer } from "vite";
import { chromium } from "playwright-core";

const [w = "1920", h = "1080", times = "0,9,14"] = process.argv.slice(2);
const server = await createServer({ server: { port: 0 }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: "networkidle" });
  for (const t of times.split(",").map(Number)) {
    const r = await page.evaluate(
      (target) =>
        new Promise((res) => {
          const xs = [];
          let t0 = 0;
          const tick = () => {
            if (window.chaos.t >= target) {
              if (!xs.length) t0 = performance.now();
              xs.push(window.chaos.frameMs);
            }
            if (xs.length < 240) requestAnimationFrame(tick);
            else res({ ms: xs.sort((a, b) => a - b), fps: (240 * 1000) / (performance.now() - t0) });
          };
          requestAnimationFrame(tick);
        }),
      t,
    );
    const q = (p) => r.ms[Math.min(r.ms.length - 1, Math.floor(r.ms.length * p))].toFixed(2);
    console.log(
      `${w}x${h} from sim t=${t}s: frame CPU median ${q(0.5)} ms, p95 ${q(0.95)} ms, max ${q(1)} ms; ${r.fps.toFixed(0)} fps delivered`,
    );
  }
} finally {
  await browser.close();
  await server.close();
}
