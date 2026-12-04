// Unit tests for the By Heart word splitter and hidden-word order
// (src/lib/arabicWords.ts). The iOS twin is RIZQ-iOS/RIZQTests/ArabicWordsTests.swift
// and uses the same vectors.
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { hiddenWordIndices, tokenizeArabic, wordOrderKey } from '@/lib/arabicWords';

const require = createRequire(import.meta.url);
const { duas } = require('../../scripts/seed-firestore.cjs') as {
  duas: Array<{ id: number; arabicText: string; words?: Array<{ ar: string }> }>;
};

describe('tokenizeArabic', () => {
  it('matches the content review word list for every dua', () => {
    for (const dua of duas) {
      const tokens = tokenizeArabic(dua.arabicText);
      expect(dua.words, `dua ${dua.id} has words`).toBeDefined();
      expect(tokens.map((t) => t.core), `dua ${dua.id}`).toEqual(dua.words!.map((w) => w.ar));
    }
  });

  it('rebuilds the original text from core + trailing', () => {
    for (const dua of duas) {
      const tokens = tokenizeArabic(dua.arabicText);
      expect(tokens.map((t) => t.core + t.trailing).join(' ')).toBe(dua.arabicText);
    }
  });

  it('gives dua 3 nine words', () => {
    expect(tokenizeArabic(duas.find((d) => d.id === 3)!.arabicText)).toHaveLength(9);
  });

  it('attaches the 8 Quranic pause marks of Ayatul Kursi to the word before', () => {
    const tokens = tokenizeArabic(duas.find((d) => d.id === 6)!.arabicText);
    expect(tokens).toHaveLength(50);
    expect(tokens.filter((t) => t.trailing.trim() !== '')).toHaveLength(8);
  });

  it('keeps a word with a superscript alef as one token (dua 12)', () => {
    const tokens = tokenizeArabic(duas.find((d) => d.id === 12)!.arabicText);
    expect(tokens).toHaveLength(4);
    expect(tokens[2].core).toContain('ٰ');
  });

  it('splits trailing punctuation off a word', () => {
    expect(tokenizeArabic('أَعُوذُ، بِاللَّهِ.')).toEqual([
      { index: 0, core: 'أَعُوذُ', trailing: '،' },
      { index: 1, core: 'بِاللَّهِ', trailing: '.' },
    ]);
  });
});

describe('hiddenWordIndices', () => {
  it('matches the spot keys', () => {
    expect(wordOrderKey(1, 12)).toBe(2070122230);
    expect(wordOrderKey(0, 12)).toBe(3644458021);
  });

  it.each([
    // [n, duaId, L1, L2, L3]
    [4, 12, [3], [1, 3], [1, 2, 3]],
    [6, 9, [2, 5], [1, 2, 5], [1, 2, 3, 4, 5]],
    [9, 3, [2, 5, 8], [2, 4, 5, 7, 8], [1, 2, 4, 5, 6, 7, 8]],
    [
      23,
      1,
      [5, 8, 13, 16, 18, 21],
      [2, 5, 7, 8, 10, 12, 13, 15, 16, 18, 20, 21],
      [1, 2, 4, 5, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22],
    ],
  ])('n=%i dua %i gives the shared vectors', (n, duaId, l1, l2, l3) => {
    expect(hiddenWordIndices(n, duaId, 1)).toEqual(l1);
    expect(hiddenWordIndices(n, duaId, 2)).toEqual(l2);
    expect(hiddenWordIndices(n, duaId, 3)).toEqual(l3);
  });

  it('hides nothing at level 0 and everything at levels 4 and 5', () => {
    expect(hiddenWordIndices(9, 3, 0)).toEqual([]);
    expect(hiddenWordIndices(9, 3, 4)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(hiddenWordIndices(9, 3, 5)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('keeps the first word at levels 1 to 3, and a one-word dua hides nothing', () => {
    for (const level of [1, 2, 3]) expect(hiddenWordIndices(9, 3, level)).not.toContain(0);
    expect(hiddenWordIndices(1, 3, 2)).toEqual([]);
  });

  it('only grows: each level hides a superset of the level below', () => {
    for (const level of [1, 2, 3, 4]) {
      const lower = hiddenWordIndices(23, 1, level);
      const higher = hiddenWordIndices(23, 1, level + 1);
      expect(lower.every((i) => higher.includes(i))).toBe(true);
    }
  });
});
