import { test, expect } from '@playwright/test';
import { signInAsEmulatorUser } from './helpers/auth';

const EMULATOR_AUTH_URL = 'http://127.0.0.1:9099';
const EMULATOR_FIRESTORE_URL = 'http://127.0.0.1:8080';

test.describe('Firebase Auth flow', () => {
  test.beforeEach(async ({ page }) => {
    // Reset emulator state
    await page.request.delete(
      `${EMULATOR_AUTH_URL}/emulator/v1/projects/rizq-app-c6468/accounts`
    );
    await page.request.delete(
      `${EMULATOR_FIRESTORE_URL}/emulator/v1/projects/rizq-app-c6468/databases/(default)/documents`
    );
  });

  test('signing in creates a user_profiles doc', async ({ page }) => {
    await page.goto('/signin');
    await signInAsEmulatorUser(page, {
      email: 'newuser@example.com',
      displayName: 'New User',
    });

    // Bearer owner bypasses security rules — necessary because rules disallow
    // listing user_profiles (only the owner can read their own doc).
    // Poll because the profile write fires from onAuthStateChanged after the
    // redirect, so it may not be visible the instant the URL changes.
    await expect
      .poll(
        async () => {
          const res = await page.request.get(
            `${EMULATOR_FIRESTORE_URL}/v1/projects/rizq-app-c6468/databases/(default)/documents/user_profiles`,
            { headers: { Authorization: 'Bearer owner' } }
          );
          const data = await res.json();
          return data.documents?.length ?? 0;
        },
        { timeout: 5000 }
      )
      .toBe(1);
  });
});
