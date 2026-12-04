// check.mjs: behaviour checks of the dev-only preview (needs the dev server on port 8097).
//   node docs/design/mascot/tools/check.mjs
// 1. The live scene moves. 2. Reduced motion shows the still frame and no clock runs.
// 3. A scene scrolled off screen stops its clock. 4. The loop closes: frame 0 equals one period later.
import { chromium } from "playwright";

const BASE = process.env.MASCOT_PREVIEW ?? "http://127.0.0.1:8097/src/components/mascot/preview/index.html";
const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
  if (!ok) failed += 1;
};
const armOf = (svg) => svg.querySelector('[data-part="armL-f-upper"]').getAttribute("transform");

// 1 and 3: live page.
let page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
await page.goto(BASE);
await page.waitForSelector('svg[data-live="true"]');
const first = page.locator("svg[role=img]").first();
const a = await first.evaluate(armOf);
await page.waitForTimeout(700);
const b = await first.evaluate(armOf);
check("live scene: the arm moves between two reads 700 ms apart", a !== b);
check("live scene on screen: data-live is true", (await first.getAttribute("data-live")) === "true");
const last = page.locator("svg[role=img]").last();
check("scene far down the page: data-live is false", (await last.getAttribute("data-live")) === "false");
const c = await last.evaluate(armOf);
await page.waitForTimeout(500);
check("scene far down the page: nothing changes", c === (await last.evaluate(armOf)));
await last.scrollIntoViewIfNeeded();
const becomes = async (locator, value) => {
  for (let i = 0; i < 30; i++) {
    if ((await locator.getAttribute("data-live")) === value) return true;
    await page.waitForTimeout(100);
  }
  return false;
};
check("scrolled into view: its clock starts", await becomes(last, "true"));
check("first scene now off screen: its clock stops", await becomes(first, "false"));
await page.close();

// 2: reduced motion.
page = await browser.newPage({ viewport: { width: 1400, height: 800 }, reducedMotion: "reduce" });
await page.goto(BASE);
await page.waitForSelector("svg[role=img]");
await page.waitForTimeout(300);
const reduced = page.locator("svg[role=img]").first();
const r1 = await reduced.evaluate((svg) => svg.innerHTML);
await page.waitForTimeout(600);
const r2 = await reduced.evaluate((svg) => svg.innerHTML);
check("reduced motion: data-live is false", (await reduced.getAttribute("data-live")) === "false");
check("reduced motion: the drawing does not change", r1 === r2);
await page.goto(`${BASE}?frame=1&t=3200&size=320`);
await page.waitForSelector("#shot svg");
const still = await page.locator("#shot svg").evaluate((svg) => svg.innerHTML.replace(/mw\w+?-/g, "id-"));
check("reduced motion shows the still frame (frame 0)", r1.replace(/mw\w+?-/g, "id-") === still);

// 4: loop seam. The loop must close exactly; the hand-over from the intro may differ by a
// rounding step, because trailing parts still read the last 150 ms of the intro.
const frameAt = async (ms) => {
  await page.evaluate((t) => window.__mascotSetT(t), ms);
  await page.waitForFunction((t) => document.getElementById("shot").dataset.t === String(t), ms);
  return page.locator("#shot svg").evaluate((svg) => svg.innerHTML.replace(/mw\w+?-/g, "id-"));
};
const one = await frameAt(3200 + 24000);
const two = await frameAt(3200 + 48000);
check("loop seam: one period later equals two periods later, exactly", one === two);
const numbers = (html) => (html.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
const n0 = numbers(still);
const n1 = numbers(one);
let worst = 0;
for (let i = 0; i < n0.length; i++) worst = Math.max(worst, Math.abs(n0[i] - n1[i]));
check("intro hand-over: frame 0 equals the loop's start within 0.05 units", n0.length === n1.length && worst <= 0.05, `worst ${worst.toFixed(3)}`);

await browser.close();
process.exitCode = failed ? 1 : 0;
