import type { Page } from '@playwright/test';

export const EMULATOR_PROJECT_ID = 'rizq-app-c6468';
export const EMULATOR_AUTH_URL = 'http://127.0.0.1:9099';
export const EMULATOR_FIRESTORE_URL = 'http://127.0.0.1:8080';

export interface EmulatorUser {
  email: string;
  displayName: string;
}

/**
 * Wipe all auth + firestore state in the local emulator so each test starts clean.
 * No-ops gracefully if the emulator isn't running (tests that depend on the
 * emulator will fail later with a more specific error).
 */
export async function resetEmulatorState(page: Page): Promise<void> {
  await page.request.delete(
    `${EMULATOR_AUTH_URL}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/accounts`
  );
  await page.request.delete(
    `${EMULATOR_FIRESTORE_URL}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/databases/(default)/documents`
  );
}

const TEST_PASSWORD = 'e2e-Passw0rd!';

/**
 * Sign in as a synthetic test user WITHOUT the Google popup (the popup is
 * flaky on CI runners). Creates the account in the Auth emulator over REST,
 * then signs in through the app's own email and password form.
 *
 * Assumes the SignInPage is already on screen.
 */
export async function signInAsEmulatorUser(
  page: Page,
  { email, displayName }: EmulatorUser
): Promise<void> {
  const res = await page.request.post(
    `${EMULATOR_AUTH_URL}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`,
    {
      data: { email, password: TEST_PASSWORD, displayName, returnSecureToken: false },
    }
  );
  if (!res.ok() && !(await res.text()).includes('EMAIL_EXISTS')) {
    throw new Error(`Emulator signUp failed: ${res.status()} ${await res.text()}`);
  }

  await page.locator('input[type="email"], input[placeholder="you@example.com"]').first().fill(email);
  await page.locator('input[type="password"]').first().fill(TEST_PASSWORD);
  await page.getByRole('button', { name: /^sign in$/i }).click();

  // Cold Vite dev server can take a while to compile the HomePage chunk.
  await page.waitForURL((url) => !url.pathname.includes('signin'), {
    timeout: 60_000,
  });

  // Dismiss the first-run WelcomeModal so it doesn't intercept later clicks.
  await page.evaluate(() => {
    window.localStorage.setItem('rizq_welcome_shown', 'true');
  });
}

/**
 * Seed a single Firestore document via the emulator REST API.
 *
 * Uses PATCH on the documents endpoint (Firestore REST shape) so we can pass
 * an explicit document ID. `fields` must be a plain object of primitive values
 * — they are converted to Firestore's typed-value wire format here.
 */
export async function seedFirestoreDoc(
  page: Page,
  collection: string,
  docId: string,
  fields: Record<string, string | number | boolean>
): Promise<void> {
  const wireFields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === 'string') {
      wireFields[key] = { stringValue: value };
    } else if (typeof value === 'boolean') {
      wireFields[key] = { booleanValue: value };
    } else if (Number.isInteger(value)) {
      wireFields[key] = { integerValue: String(value) };
    } else {
      wireFields[key] = { doubleValue: value };
    }
  }

  const url =
    `${EMULATOR_FIRESTORE_URL}/v1/projects/${EMULATOR_PROJECT_ID}` +
    `/databases/(default)/documents/${collection}/${docId}`;

  const res = await page.request.patch(url, {
    headers: { Authorization: 'Bearer owner' },
    data: { fields: wireFields },
  });

  if (!res.ok()) {
    const body = await res.text();
    throw new Error(
      `Failed to seed ${collection}/${docId}: ${res.status()} ${body}`
    );
  }
}
