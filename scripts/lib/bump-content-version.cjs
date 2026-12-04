/**
 * Raise (or set) the content version in `meta/content`.
 *
 * Web and iOS ship content/content.json inside the app. They read this one
 * small doc and only download content again when its `version` is higher than
 * the version they hold. So every Admin SDK script that changes content
 * (duas, journeys, journey_duas, categories, collections) must call this after
 * its write succeeds.
 *
 *   await bumpContentVersion(db)        // version + 1
 *   await bumpContentVersion(db, 7)     // version = 7 (seed and export)
 *
 * firebase-admin is loaded inside the function, so requiring this file (for
 * example from a test that loads the seed data) starts nothing.
 */
module.exports = async function bumpContentVersion(db, toVersion) {
  const { FieldValue } = require('firebase-admin/firestore');
  const version =
    Number.isInteger(toVersion) && toVersion > 0 ? toVersion : FieldValue.increment(1);
  await db.doc('meta/content').set(
    { version, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
};
