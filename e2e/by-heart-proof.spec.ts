import { test, expect, type Page } from '@playwright/test';
import { resetEmulatorState, signInAsEmulatorUser } from './helpers/auth';

/**
 * By Heart proof (Feature 1) on dua 3, at a 375 x 812 phone viewport.
 * Runs against the emulators and the dev server (the proof is dev only).
 * Set BY_HEART_SHOTS=1 to also write the review screenshots to
 * docs/design/by-heart/.
 */

const SHOTS = process.env.BY_HEART_SHOTS === '1';
const SHOT_DIR = 'docs/design/by-heart';

async function openProof(page: Page, level: number, opts: { dark?: boolean } = {}) {
  await page.goto(`/practice/3?byHeartLevel=${level}`);
  await page.locator('[data-byheart-line]').waitFor();
  // Measure only with the Arabic font in place (Amiri loads from the web).
  await page.evaluate(async () => {
    await document.fonts.load('30px Amiri', 'اللَّهُمَّ');
    await document.fonts.ready;
  });
  if (opts.dark) await page.evaluate(() => document.documentElement.classList.add('dark'));
  // Let the entry animations settle.
  await page.waitForTimeout(1200);
}

/** Review screenshot: still 375 px wide, but tall enough that the bottom bar does not cover the By Heart buttons. */
async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  await page.setViewportSize({ width: 375, height: 1180 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOT_DIR}/${name}.png` });
  await page.setViewportSize({ width: 375, height: 812 });
}

const counter = (page: Page) => page.getByText(/^\d+ \/ 1$/);
const wordWidths = (page: Page) =>
  page.$$eval('[data-word-index]', (els) => els.map((e) => Math.round(e.getBoundingClientRect().width * 2) / 2));
const wordTops = (page: Page) =>
  page.$$eval('[data-word-index]', (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));

test.describe('By Heart proof on dua 3', () => {
  test.use({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });

  test.beforeEach(async ({ page }) => {
    // Dua content is bundled with the app (content/content.json), so only auth needs the emulator.
    await resetEmulatorState(page);
    await page.goto('/signin');
    await signInAsEmulatorUser(page, { email: 'byheart@example.com', displayName: 'By Heart' });
  });

  test('levels hide words as gold bars at word width without moving any word', async ({ page }) => {
    await openProof(page, 0);
    const widths0 = await wordWidths(page);
    const tops0 = await wordTops(page);
    expect(widths0).toHaveLength(9);
    expect(new Set(tops0).size).toBeGreaterThan(1); // dua 3 wraps, so RTL wrapping is tested
    // Word 0 is the rightmost word on the first line.
    const boxes = await page.$$eval('[data-word-index]', (els) => els.map((e) => e.getBoundingClientRect()));
    const firstLine = boxes.filter((b) => Math.round(b.top) === Math.round(boxes[0].top));
    expect(Math.max(...firstLine.map((b) => b.right))).toBe(boxes[0].right);
    await shot(page, `web-level-0`);

    for (const level of [2, 4, 5]) {
      await openProof(page, level);
      expect(await wordWidths(page)).toEqual(widths0);
      expect(await wordTops(page)).toEqual(tops0);
      const hiddenCount = await page.locator('.sr-only', { hasText: 'hidden word' }).count();
      expect(hiddenCount).toBe(level === 2 ? 5 : 9);
      await shot(page, `web-level-${level}`);
    }
    // Level 5: every word is a gold bar exactly as wide as the word, 40% of the line high.
    const bars = await page.$$eval('[data-word-index]', (els) =>
      els.map((e) => {
        const box = e.getBoundingClientRect();
        const bar = e.querySelector('span[aria-hidden="true"].rounded-full')!.getBoundingClientRect();
        return { boxW: box.width, barW: bar.width, ratio: bar.height / box.height, opacity: getComputedStyle(e.querySelector('span[aria-hidden="true"].rounded-full')!).opacity };
      }),
    );
    for (const b of bars) {
      expect(Math.abs(b.barW - b.boxW)).toBeLessThanOrEqual(0.5);
      expect(b.ratio).toBeGreaterThan(0.38);
      expect(b.ratio).toBeLessThan(0.42);
      expect(b.opacity).toBe('1');
    }
    await expect(page.getByText('Transliteration hidden')).toBeVisible();
    await expect(page.getByText('Translation hidden')).toBeVisible();

    if (SHOTS) {
      await openProof(page, 2, { dark: true });
      await shot(page, 'web-level-2-dark');
    }
  });

  test('controls, words and the meaning card never count a repetition', async ({ page }) => {
    await openProof(page, 2);
    await expect(counter(page)).toHaveText('0 / 1');

    // Open a visible word's meaning.
    await page.getByRole('button', { name: /^Allahumma\. Shows meaning/ }).click();
    const card = page.getByRole('dialog', { name: 'Meaning of Allahumma' });
    await expect(card).toBeVisible();
    await expect(card).toContainText('O Allah');
    await expect(card).toContainText('Unreviewed draft');
    await shot(page, 'web-word-meaning');
    await card.click();
    await expect(counter(page)).toHaveText('0 / 1');
    // A tap on the card that only closes the meaning does not count either.
    await page.getByText('Tap anywhere to count').click();
    await expect(card).toBeHidden();
    await expect(counter(page)).toHaveText('0 / 1');

    // Keyboard: Escape closes and returns focus to the word.
    const allahumma = page.getByRole('button', { name: /^Allahumma\. Shows meaning/ });
    await allahumma.focus();
    await page.keyboard.press('Enter');
    await expect(card).toBeVisible();
    await expect(card).toBeFocused(); // focus moves into the card for screen readers
    await page.keyboard.press('Escape');
    await expect(card).toBeHidden();
    await expect(allahumma).toBeFocused();
    // Arrow Left moves to the next visible word (the line is right to left).
    // Level 2 shows words 0, 1, 3 and 6.
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('button', { name: /^ikfinee\. Shows meaning/ })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('button', { name: /^'an\. Shows meaning/ })).toBeFocused();
    await page.keyboard.press('Home');
    await expect(allahumma).toBeFocused();

    // "I knew it" (level forced, so due): promotes and does not count.
    await page.getByRole('button', { name: 'I knew it' }).click();
    await expect(page.getByText('Level 3 of 5')).toBeVisible();
    await expect(page.getByText(/Well done\. Next step on/)).toBeVisible();
    await page.getByRole('button', { name: 'I knew it' }).click();
    await expect(page.getByText(/Your next step is on/)).toBeVisible();
    await expect(page.getByText('Level 3 of 5')).toBeVisible();
    await expect(counter(page)).toHaveText('0 / 1');

    // Saved on this device only.
    const stored = await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.startsWith('rizq_by_heart_')).map((k) => localStorage.getItem(k)),
    );
    expect(stored).toHaveLength(1);
    expect(JSON.parse(stored[0]!).duas['3'].level).toBe(3);

    // "Show me": reveals every word, announces it, focuses the line, no count.
    await page.getByRole('button', { name: 'Show me' }).click();
    await expect(page.locator('p[aria-live="polite"]', { hasText: 'All words shown' })).toBeVisible();
    await expect(page.locator('.sr-only', { hasText: 'hidden word' })).toHaveCount(0);
    await expect(page.locator('[data-byheart-line]')).toBeFocused();
    await expect(counter(page)).toHaveText('0 / 1');

    // The saved level comes back after a reload (no forced level this time).
    await page.goto('/practice/3');
    await page.locator('[data-byheart-line]').waitFor();
    await expect(page.getByText('Level 3 of 5')).toBeVisible();
    await expect(page.locator('.sr-only', { hasText: 'hidden word' })).toHaveCount(7);

    // A plain tap on the card still counts (the card itself is unchanged).
    await page.getByText('Tap anywhere to count').click();
    await expect(page.getByText('Completed!').first()).toBeVisible();
  });

  test('peek shows hidden words, by keyboard toggle and by pointer hold', async ({ page }) => {
    await openProof(page, 4);
    const peek = page.getByRole('button', { name: 'Peek' });
    await peek.focus();
    await page.keyboard.press('Enter');
    await expect(peek).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.sr-only', { hasText: 'hidden word' })).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(peek).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.sr-only', { hasText: 'hidden word' })).toHaveCount(9);

    // Pointer: everything shows while the button is held, and hides on release.
    await peek.hover();
    await page.mouse.down();
    await expect(page.locator('.sr-only', { hasText: 'hidden word' })).toHaveCount(0);
    await expect(page.getByText('Transliteration hidden')).toBeHidden();
    await page.mouse.up();
    await expect(page.locator('.sr-only', { hasText: 'hidden word' })).toHaveCount(9);
    await expect(counter(page)).toHaveText('0 / 1');
  });

  test('reduced motion shows the end state at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/practice/3?byHeartLevel=0');
    await page.locator('[data-byheart-line]').waitFor();
    await page.waitForTimeout(800);
    // Sample every bar on every frame for 500 ms from the click. With motion on,
    // a new bar spends at least 360 ms part-faded (120 ms delay + 240 ms fade).
    // With reduced motion it must jump straight from hidden to fully shown.
    const sampling = page.evaluate(
      () =>
        new Promise<{ partial: number; final: string[] }>((resolve) => {
          const read = () =>
            [...document.querySelectorAll('[data-word-index] > span[aria-hidden="true"].rounded-full')].map(
              (e) => getComputedStyle(e).opacity,
            );
          let partial = 0;
          const start = performance.now();
          const tick = () => {
            partial += read().filter((o) => Number(o) > 0.01 && Number(o) < 0.99).length;
            if (performance.now() - start < 500) requestAnimationFrame(tick);
            else resolve({ partial, final: read() });
          };
          requestAnimationFrame(tick);
        }),
    );
    await page.getByRole('button', { name: 'I knew it' }).click();
    const { partial, final } = await sampling;
    expect(partial).toBe(0);
    expect(final.filter((o) => o === '1').length).toBe(3);
    await shot(page, `web-level-1-reduced-motion`);
  });
});
