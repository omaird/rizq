/**
 * By Heart proof (Feature 1): word data for the ONE proof dua.
 *
 * Copied unchanged from dua 3 in scripts/seed-firestore.cjs (content review,
 * status "source-checked", not "reviewed"). tests/unit/byHeartProofFixture.test.ts
 * fails if the two drift apart. The proof is dev-only, so this file never
 * reaches a production build. Do not write meanings here by hand.
 */

export interface ProofWord {
  ar: string;
  tr: string;
  en: string;
}

export const BY_HEART_PROOF_DUA_ID = 3;

export const BY_HEART_PROOF_WORDS_STATUS: string = "source-checked";

export const BY_HEART_PROOF_WORDS: readonly ProofWord[] = [
  { ar: "اللَّهُمَّ", tr: "Allahumma", en: "O Allah" },
  { ar: "اكْفِنِي", tr: "ikfinee", en: "suffice me" },
  { ar: "بِحَلَالِكَ", tr: "bi-halaalika", en: "with what You made lawful" },
  { ar: "عَنْ", tr: "'an", en: "instead of" },
  { ar: "حَرَامِكَ", tr: "haraamika", en: "what You made unlawful" },
  { ar: "وَأَغْنِنِي", tr: "wa aghninee", en: "and make me free of need" },
  { ar: "بِفَضْلِكَ", tr: "bi-fadlika", en: "by Your bounty" },
  { ar: "عَمَّنْ", tr: "'amman", en: "of anyone" },
  { ar: "سِوَاكَ", tr: "siwaak", en: "other than You" },
];
