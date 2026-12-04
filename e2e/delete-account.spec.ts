import { test, expect, type Page } from '@playwright/test';
import {
  EMULATOR_AUTH_URL,
  EMULATOR_FIRESTORE_URL,
  EMULATOR_PROJECT_ID,
  resetEmulatorState,
  signInAsEmulatorUser,
} from './helpers/auth';

const DOCS_URL = `${EMULATOR_FIRESTORE_URL}/v1/projects/${EMULATOR_PROJECT_ID}/databases/(default)/documents`;
const OWNER = { Authorization: 'Bearer owner' };

interface ListedDoc {
  name: string;
}

// `Bearer owner` bypasses security rules: the test reads as an admin would.
async function listDocs(page: Page, path: string): Promise<ListedDoc[]> {
  const res = await page.request.get(`${DOCS_URL}/${path}`, { headers: OWNER });
  if (!res.ok()) return [];
  const body = (await res.json()) as { documents?: ListedDoc[] };
  return body.documents ?? [];
}

async function seedDoc(page: Page, path: string): Promise<void> {
  const res = await page.request.patch(`${DOCS_URL}/${path}`, {
    headers: OWNER,
    data: { fields: { xpEarned: { integerValue: '10' } } },
  });
  expect(res.ok()).toBeTruthy();
}

async function listAuthUsers(page: Page): Promise<unknown[]> {
  const res = await page.request.post(
    `${EMULATOR_AUTH_URL}/identitytoolkit.googleapis.com/v1/projects/${EMULATOR_PROJECT_ID}/accounts:query`,
    { headers: OWNER, data: {} }
  );
  const body = (await res.json()) as { userInfo?: unknown[] };
  return body.userInfo ?? [];
}

test.describe('Delete account', () => {
  // Both tests reset and count the one shared emulator: never run them in parallel.
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ page }) => {
    await resetEmulatorState(page);
  });

  test('deletes the Firestore data and the auth user after a confirm dialog', async ({ page }) => {
    await page.goto('/signin');
    await signInAsEmulatorUser(page, {
      email: 'delete-me@example.com',
      displayName: 'Delete Me',
    });

    // Wait for the profile, then read the uid from its document name.
    await expect.poll(async () => (await listDocs(page, 'user_profiles')).length, { timeout: 60_000 }).toBe(1);
    const [profile] = await listDocs(page, 'user_profiles');
    const uid = profile.name.split('/').pop() as string;

    await seedDoc(page, `user_activity/${uid}/dates/2026-12-03`);
    await seedDoc(page, `user_progress/${uid}/duas/1`);
    await seedDoc(page, `user_routines/${uid}`);

    await page.goto('/settings');
    await page.getByRole('button', { name: 'Delete Account' }).click();

    // Nothing is deleted until the user confirms.
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Delete your account?');
    expect(await listDocs(page, 'user_profiles')).toHaveLength(1);

    await dialog.getByRole('button', { name: 'Delete Account' }).click();

    await expect.poll(async () => (await listAuthUsers(page)).length, { timeout: 15_000 }).toBe(0);
    expect(await listDocs(page, 'user_profiles')).toHaveLength(0);
    expect(await listDocs(page, `user_activity/${uid}/dates`)).toHaveLength(0);
    expect(await listDocs(page, `user_progress/${uid}/duas`)).toHaveLength(0);
    expect(await listDocs(page, 'user_routines')).toHaveLength(0);

    // The user is signed out and leaves Settings (public page or sign-in page).
    await expect(page).not.toHaveURL(/\/settings/);
  });

  test('cancel keeps the account', async ({ page }) => {
    await page.goto('/signin');
    await signInAsEmulatorUser(page, {
      email: 'keep-me@example.com',
      displayName: 'Keep Me',
    });
    await expect.poll(async () => (await listDocs(page, 'user_profiles')).length, { timeout: 60_000 }).toBe(1);

    await page.goto('/settings');
    await page.getByRole('button', { name: 'Delete Account' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();

    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    expect(await listAuthUsers(page)).toHaveLength(1);
    expect(await listDocs(page, 'user_profiles')).toHaveLength(1);
  });
});
