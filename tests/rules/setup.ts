import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import * as fs from 'fs';
import * as path from 'path';

// `firebase emulators:exec` sets FIRESTORE_EMULATOR_HOST for the test process.
// Use it when present, so the tests also run when the emulator is on another
// port (for example when port 8080 is already in use).
function emulatorAddress(): { host: string; port: number } {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
  return { host: host || '127.0.0.1', port: Number(port) || 8080 };
}

export async function getTestEnv(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: 'rizq-app-c6468',
    firestore: {
      rules: fs.readFileSync(path.resolve(__dirname, '../../firestore.rules'), 'utf8'),
      ...emulatorAddress(),
    },
  });
}
