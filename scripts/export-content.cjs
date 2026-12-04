#!/usr/bin/env node
/**
 * Export live Firestore content back into content/content.json.
 *
 *   node scripts/export-content.cjs --diff   show what differs; write NOTHING
 *   node scripts/export-content.cjs          write content/content.json, copy it
 *                                            to the apps, and make sure
 *                                            meta/content exists at that version
 *
 * Needs a service account key (GOOGLE_APPLICATION_CREDENTIALS or
 * scripts/service-account-key.json). It reads the PRODUCTION project. Only the
 * owner runs it. See docs/APP-CHECK-SETUP.md and CLAUDE.md, "Zero-Cost Rules".
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const bumpContentVersion = require('./lib/bump-content-version.cjs');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(ROOT, 'content', 'content.json');

function initDb() {
  const admin = require('firebase-admin');
  const keyPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(__dirname, 'service-account-key.json');
  if (fs.existsSync(keyPath)) {
    admin.initializeApp({ credential: admin.credential.cert(require(keyPath)) });
  } else {
    admin.initializeApp({ projectId: 'rizq-app-c6468' });
  }
  return admin.firestore();
}

function clean(data) {
  const { createdAt: _c, updatedAt: _u, ...rest } = data;
  return rest;
}

async function readAll(db, name) {
  const snap = await db.collection(name).get();
  return snap.docs.map((d) => clean(d.data()));
}

async function main() {
  const diffOnly = process.argv.includes('--diff');
  const current = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
  const db = initDb();

  const [categories, collections, duas, journeys, journeyDuas, meta] = await Promise.all([
    readAll(db, 'categories'),
    readAll(db, 'collections'),
    readAll(db, 'duas'),
    readAll(db, 'journeys'),
    readAll(db, 'journey_duas'),
    db.doc('meta/content').get(),
  ]);
  const byId = (a, b) => (a.id ?? 0) - (b.id ?? 0);
  const remoteVersion = meta.exists ? meta.data().version : null;

  const exported = {
    version: Number.isInteger(remoteVersion) ? remoteVersion : current.version,
    categories: categories.sort(byId),
    collections: collections.sort(byId),
    duas: duas.sort(byId),
    journeys: journeys.sort(byId),
    journeyDuas: journeyDuas.sort(
      (a, b) => a.journeyId - b.journeyId || (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    ),
  };

  if (diffOnly) {
    let same = true;
    for (const key of Object.keys(exported)) {
      const a = JSON.stringify(current[key]);
      const b = JSON.stringify(exported[key]);
      if (a !== b) {
        same = false;
        console.log(`DIFFERS: ${key}`);
        if (Array.isArray(current[key])) {
          console.log(`  file: ${current[key].length} items, firestore: ${exported[key].length} items`);
        } else {
          console.log(`  file: ${a}, firestore: ${b}`);
        }
      }
    }
    if (!meta.exists) console.log('meta/content does not exist yet (the export without --diff creates it).');
    console.log(same ? 'No differences.' : 'Differences found. Nothing was written.');
    process.exit(0);
  }

  fs.writeFileSync(SOURCE, JSON.stringify(exported, null, 2) + '\n');
  execFileSync(process.execPath, [path.join(__dirname, 'build-content.cjs')], { stdio: 'inherit' });
  if (!meta.exists) {
    await bumpContentVersion(db, exported.version);
    console.log(`created meta/content at version ${exported.version}`);
  }
  console.log(`exported content version ${exported.version}`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
