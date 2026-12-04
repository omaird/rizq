import { test, expect } from '@playwright/test';

// Public pages. No sign-in and no emulator data needed.

test.describe('Landing page honesty', () => {
  test('shows no invented user numbers', async ({ page }) => {
    await page.goto('/');
    // Wait for the real page, not the auth loading spinner.
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Connect with your');

    await expect(page.getByText('+2k')).toHaveCount(0);
    await expect(page.getByText(/join thousands/i)).toHaveCount(0);
    await expect(page.getByText(/achievements/i)).toHaveCount(0);
    await expect(page.getByText(/premium/i)).toHaveCount(0);
  });

  test('footer links go to real legal pages, and there is no About link', async ({ page }) => {
    await page.goto('/');
    const footer = page.locator('footer');
    await expect(footer.getByRole('link', { name: 'About' })).toHaveCount(0);

    await footer.getByRole('link', { name: 'Privacy' }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
  });
});

test.describe('Legal pages', () => {
  test('/privacy renders with the draft notice', async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
    await expect(page.getByTestId('legal-draft-notice')).toContainText('Draft, pending owner review');
    await expect(page.getByRole('heading', { name: 'What we store about you' })).toBeVisible();
    await expect(page.getByText('Oops! Page not found')).toHaveCount(0);
  });

  test('/terms renders with the draft notice', async ({ page }) => {
    await page.goto('/terms');
    await expect(page.getByRole('heading', { level: 1, name: 'Terms' })).toBeVisible();
    await expect(page.getByTestId('legal-draft-notice')).toContainText('Draft, pending owner review');
    await expect(page.getByRole('heading', { name: 'Price' })).toBeVisible();
    await expect(page.getByText('Oops! Page not found')).toHaveCount(0);
  });

  test('/about is not a page', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByText('Oops! Page not found')).toBeVisible();
  });
});
