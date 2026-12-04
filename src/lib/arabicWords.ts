/**
 * The Arabic word splitter and the hidden-word order for By Heart.
 * See .agents/plans/by-heart-and-meanings.md, "The Arabic word splitter".
 *
 * Pure: no React, no Firestore. The iOS twin is
 * RIZQ-iOS/RIZQKit/Models/ArabicWords.swift. Keep the two in step: both use
 * the same contract and pass the same test vectors.
 */

export interface ArabicToken {
  /** Position of the word in the dua, from 0. */
  index: number;
  /** The word itself, diacritics included. This is what hides. */
  core: string;
  /** Punctuation or Quranic pause marks after the word. Always visible. */
  trailing: string;
}

/** A piece made only of combining marks or Quranic annotation signs. */
const MARK_ONLY = /^[\p{M}ۖ-ۭ]+$/u;
/** Arabic and Latin punctuation that is split off the end of a word. */
const TRAILING_PUNCT = /[،؛,.۔]+$/u;

/** Split on U+0020 only, so diacritics always stay with their word. */
export function tokenizeArabic(text: string): ArabicToken[] {
  const tokens: ArabicToken[] = [];
  for (const piece of text.split(" ")) {
    if (piece === "") continue;
    const previous = tokens[tokens.length - 1];
    if (MARK_ONLY.test(piece) && previous) {
      previous.trailing = `${previous.trailing} ${piece}`;
      continue;
    }
    const punct = TRAILING_PUNCT.exec(piece);
    const core = punct && punct.index > 0 ? piece.slice(0, punct.index) : piece;
    const trailing = punct && punct.index > 0 ? punct[0] : "";
    tokens.push({ index: tokens.length, core, trailing });
  }
  return tokens;
}

/** Share of words hidden at each level 0 to 5. */
export const HIDE_SHARE = [0, 0.25, 0.5, 0.75, 1, 1] as const;

/** The order key of word `i` in dua `duaId`, an unsigned 32-bit integer. */
export function wordOrderKey(i: number, duaId: number): number {
  return (Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(duaId, 0x85ebca77)) >>> 0;
}

/**
 * The word indices hidden at `level`, sorted ascending.
 * Levels 1 to 3 keep the first word as a cue. Levels 4 and 5 hide all words.
 * A higher level always hides a superset of a lower level.
 */
export function hiddenWordIndices(n: number, duaId: number, level: number): number[] {
  const clamped = Math.max(0, Math.min(5, Math.trunc(level)));
  if (n <= 0 || clamped === 0) return [];
  if (clamped >= 4) return Array.from({ length: n }, (_, i) => i);
  const count = Math.min(n - 1, Math.ceil(n * HIDE_SHARE[clamped]));
  const ranked = Array.from({ length: n - 1 }, (_, k) => k + 1).sort((a, b) => {
    const diff = wordOrderKey(a, duaId) - wordOrderKey(b, duaId);
    return diff !== 0 ? diff : a - b;
  });
  return ranked.slice(0, count).sort((a, b) => a - b);
}
