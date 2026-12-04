// capture.mjs: screenshots of the dev-only mascot preview, at exact frozen times.
//
//   npx vite --port 8097 --strictPort            (in one terminal)
//   node docs/design/mascot/tools/capture.mjs sheet  OUT.png
//   node docs/design/mascot/tools/capture.mjs frame  OUT.png  T_MS [EYES] [SIZE]
//   node docs/design/mascot/tools/capture.mjs frames OUT_DIR  START_MS END_MS FPS [EYES] [SIZE]
//
// A frame depends only on its time, so every run gives the same pictures.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.MASCOT_PREVIEW ?? "http://127.0.0.1:8097/src/components/mascot/preview/index.html";
const [mode, out, ...rest] = process.argv.slice(2);

async function launch() {
  try {
    return await chromium.launch();
  } catch {
    return await chromium.launch({ channel: "chrome" });
  }
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
page.on("pageerror", (error) => console.error("page error:", error.message));
page.on("console", (message) => {
  if (message.type() === "error") console.error("console error:", message.text());
});

if (mode === "sheet") {
  await page.goto(`${BASE}?sheet=1`);
  await page.waitForSelector("#shot svg");
  await page.waitForLoadState("networkidle");
  await page.locator("#shot").screenshot({ path: out });
} else if (mode === "frame") {
  const [t = "3200", eyes = "A", size = "400"] = rest;
  await page.goto(`${BASE}?frame=1&t=${t}&eyes=${eyes}&size=${size}`);
  await page.waitForSelector("#shot svg");
  await page.locator("#shot").screenshot({ path: out });
} else if (mode === "frames") {
  const [start, end, fps, eyes = "A", size = "400"] = rest;
  mkdirSync(out, { recursive: true });
  await page.goto(`${BASE}?frame=1&t=${start}&eyes=${eyes}&size=${size}`);
  await page.waitForSelector("#shot svg");
  const step = 1000 / Number(fps);
  let index = 0;
  for (let t = Number(start); t < Number(end) - 0.001; t += step) {
    await page.evaluate((ms) => window.__mascotSetT(ms), t);
    await page.waitForFunction((ms) => document.getElementById("shot").dataset.t === String(ms), t);
    await page.locator("#shot").screenshot({ path: `${out}/${String(index).padStart(4, "0")}.png` });
    index += 1;
  }
  console.log(`${index} frames in ${out}`);
} else {
  console.error("usage: capture.mjs sheet|frame|frames ...");
  process.exitCode = 1;
}
await browser.close();
