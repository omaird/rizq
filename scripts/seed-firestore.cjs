#!/usr/bin/env node

/**
 * Seed Firestore with RIZQ dua data
 *
 * Run with: node scripts/seed-firestore.cjs
 *
 * Prerequisites:
 * 1. npm install firebase-admin
 * 2. Download service account key from Firebase Console:
 *    Project Settings > Service Accounts > Generate new private key
 * 3. Set environment variable: export GOOGLE_APPLICATION_CREDENTIALS="/path/to/key.json"
 *    OR place the key at ./service-account-key.json
 */

const path = require('path');
const fs = require('fs');

// Firebase Admin starts only when the script runs as a command (see main()).
// This lets tests and checks load the data with require() and write nothing.
let db;
let admin;
const bumpContentVersion = require('./lib/bump-content-version.cjs');

function initFirestore() {
  admin = require('firebase-admin');
  const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    path.join(__dirname, 'service-account-key.json');

  if (fs.existsSync(serviceAccountPath)) {
    const serviceAccount = require(serviceAccountPath);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  } else {
    // Use application default credentials (works in Cloud Shell, Cloud Functions, etc.)
    admin.initializeApp({
      projectId: 'rizq-app-c6468'
    });
  }

  db = admin.firestore();
}

// ============================================
// SEED DATA
// ============================================

// The data lives in content/content.json, the one source of content truth.
// The web build and the iOS bundle get byte-identical copies from
// scripts/build-content.cjs. Edit content.json, then run `npm run content:build`.
const content = require("../content/content.json");
const { categories, collections, duas, journeys, journeyDuas } = content;

// ============================================
// SEED FUNCTIONS
// ============================================

async function seedCollection(collectionName, data, idField = 'id') {
  console.log(`\nSeeding ${collectionName}...`);
  const batch = db.batch();

  for (const item of data) {
    const docId = String(item[idField]);
    const docRef = db.collection(collectionName).doc(docId);

    // Add timestamp
    const docData = {
      ...item,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    batch.set(docRef, docData);
    console.log(`  + ${collectionName}/${docId}`);
  }

  await batch.commit();
  console.log(`✓ Seeded ${data.length} documents to ${collectionName}`);
}

async function seedJourneyDuas() {
  console.log(`\nSeeding journey_duas...`);
  const batch = db.batch();

  for (const item of journeyDuas) {
    // Create composite ID: journeyId_duaId
    const docId = `${item.journeyId}_${item.duaId}`;
    const docRef = db.collection('journey_duas').doc(docId);

    const docData = {
      ...item,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    batch.set(docRef, docData);
    console.log(`  + journey_duas/${docId}`);
  }

  await batch.commit();
  console.log(`✓ Seeded ${journeyDuas.length} documents to journey_duas`);
}

async function main() {
  console.log('='.repeat(50));
  console.log('RIZQ Firestore Seeder');
  console.log('='.repeat(50));
  console.log(`Project: rizq-app-c6468`);
  console.log(`Time: ${new Date().toISOString()}`);

  try {
    initFirestore();

    // Seed all collections
    await seedCollection('categories', categories);
    await seedCollection('duas', duas);
    await seedCollection('journeys', journeys);
    await seedJourneyDuas();
    if (collections.length > 0) {
      await seedCollection('collections', collections);
    }

    // Clients compare this number with the bundle they ship. Set it to the
    // bundle's version so Firestore and the apps start equal.
    await bumpContentVersion(db, content.version);
    console.log(`✓ meta/content.version = ${content.version}`);

    console.log('\n' + '='.repeat(50));
    console.log('✅ SEEDING COMPLETE!');
    console.log('='.repeat(50));
    console.log('\nYou can now view the data at:');
    console.log('https://console.firebase.google.com/project/rizq-app-c6468/firestore');

  } catch (error) {
    console.error('\n❌ Error seeding data:', error);
    process.exit(1);
  }

  process.exit(0);
}

// Run only as a command. require() gives the data and writes nothing.
if (require.main === module) {
  main();
}

module.exports = { categories, collections, duas, journeys, journeyDuas };
