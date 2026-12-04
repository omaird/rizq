#!/usr/bin/env node
/**
 * Validate content/content.json and copy it, byte for byte, to the two places
 * the apps read it from:
 *   - src/data/content.generated.json        (web build)
 *   - RIZQ-iOS/RIZQ/Resources/content.json   (iOS app bundle)
 *
 *   node scripts/build-content.cjs           validate, then write both copies
 *   node scripts/build-content.cjs --check   validate and compare; write nothing.
 *                                            Exit 1 if invalid or a copy differs.
 *
 * Writes nothing to Firestore.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(ROOT, 'content', 'content.json');
const TARGETS = [
  path.join(ROOT, 'src', 'data', 'content.generated.json'),
  path.join(ROOT, 'RIZQ-iOS', 'RIZQ', 'Resources', 'content.json'),
];
const TIME_SLOTS = new Set(['morning', 'anytime', 'evening']);

function validate(content) {
  const errors = [];
  if (!Number.isInteger(content.version) || content.version < 1) {
    errors.push('version must be a positive integer');
  }
  for (const key of ['categories', 'collections', 'duas', 'journeys', 'journeyDuas']) {
    if (!Array.isArray(content[key])) errors.push(`${key} must be an array`);
  }
  if (errors.length) return errors;

  const uniqueIds = (key) => {
    const seen = new Set();
    for (const item of content[key]) {
      if (!Number.isInteger(item.id)) errors.push(`${key}: id must be an integer (${JSON.stringify(item.id)})`);
      else if (seen.has(item.id)) errors.push(`${key}: duplicate id ${item.id}`);
      seen.add(item.id);
    }
    return seen;
  };
  const required = (key, fields) => {
    for (const item of content[key]) {
      for (const field of fields) {
        if (item[field] === undefined || item[field] === null || item[field] === '') {
          errors.push(`${key} ${item.id}: missing ${field}`);
        }
      }
    }
  };

  const categoryIds = uniqueIds('categories');
  uniqueIds('collections');
  const duaIds = uniqueIds('duas');
  const journeyIds = uniqueIds('journeys');
  required('categories', ['name', 'slug']);
  required('collections', ['name', 'slug']);
  required('duas', ['titleEn', 'arabicText', 'translationEn']);
  required('journeys', ['name', 'slug']);

  for (const dua of content.duas) {
    if (dua.categoryId != null && !categoryIds.has(dua.categoryId)) {
      errors.push(`duas ${dua.id}: categoryId ${dua.categoryId} does not exist`);
    }
  }

  const links = new Set();
  for (const row of content.journeyDuas) {
    const label = `journeyDuas ${row.journeyId}_${row.duaId}`;
    if (!journeyIds.has(row.journeyId)) errors.push(`${label}: journey ${row.journeyId} does not exist`);
    if (!duaIds.has(row.duaId)) errors.push(`${label}: dua ${row.duaId} does not exist`);
    if (!TIME_SLOTS.has(row.timeSlot)) errors.push(`${label}: timeSlot must be morning, anytime or evening`);
    if (links.has(`${row.journeyId}_${row.duaId}`)) errors.push(`${label}: duplicate row`);
    links.add(`${row.journeyId}_${row.duaId}`);
  }
  return errors;
}

function main() {
  const check = process.argv.includes('--check');
  const raw = fs.readFileSync(SOURCE);
  let content;
  try {
    content = JSON.parse(raw.toString('utf8'));
  } catch (error) {
    console.error(`content/content.json is not valid JSON: ${error.message}`);
    process.exit(1);
  }

  const errors = validate(content);
  if (errors.length) {
    console.error('content/content.json is invalid:');
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  if (check) {
    const stale = TARGETS.filter((t) => !fs.existsSync(t) || !fs.readFileSync(t).equals(raw));
    if (stale.length) {
      console.error('Generated content is out of step with content/content.json:');
      for (const t of stale) console.error(`  - ${path.relative(ROOT, t)}`);
      console.error('Run: npm run content:build');
      process.exit(1);
    }
    console.log(`content ok: version ${content.version}, ${content.duas.length} duas, ${content.journeys.length} journeys`);
    return;
  }

  for (const target of TARGETS) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, raw);
    console.log(`wrote ${path.relative(ROOT, target)}`);
  }
}

if (require.main === module) main();

module.exports = { validate };
