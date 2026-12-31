// Headless capture: starts Vite in-process, screenshots the page with
// headless Chrome, then shuts both down. Nothing is left running.
//   node scripts/shot.mjs <out.png> [width] [height] [query]
import { createServer } from "vite";
import { chromium } from "playwright-core";

const [out = "shot.png", w = "1280", h = "720", query = ""] = process.argv.slice(2);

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
  await page.goto(url, { waitUntil: "networkidle" });
  // Let a couple of animation frames run.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: out });
  console.log(`saved ${out} from ${url}`);
  if (errors.length) {
    console.error("page errors:\n" + errors.join("\n"));
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await server.close();
}
