import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { hiddenWordIndices, tokenizeArabic } from "@/lib/arabicWords";
import {
  EMPTY_RECORD,
  applyRating,
  isByHeartLevel,
  visibilityFor,
  weekdayName,
  type ByHeartRating,
  type ByHeartRecord,
} from "@/lib/byHeart";
import { loadByHeart, saveByHeartRecord } from "@/lib/byHeartStore";
import { BY_HEART_PROOF_DUA_ID } from "@/components/byheart/proofFixture";
import type { Dua } from "@/types/dua";

type ProofDua = Pick<Dua, "id" | "arabic" | "words" | "wordsReviewStatus">;

/**
 * By Heart proof state for ONE dua (Feature 1). Returns null for every other
 * dua and in production builds, so the practice page is unchanged there.
 *
 * Saved on this device only (localStorage). No Firestore.
 * Debug: `?byHeartLevel=0..5` forces the level for review (not saved until
 * the user rates).
 */
export function useByHeartProof(dua: ProofDua | undefined) {
  const enabled = import.meta.env.DEV && dua?.id === String(BY_HEART_PROOF_DUA_ID);
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const [searchParams] = useSearchParams();
  const forcedParam = searchParams.get("byHeartLevel");
  const forcedLevel = forcedParam === null ? null : Number(forcedParam);

  const [record, setRecord] = useState<ByHeartRecord>(EMPTY_RECORD);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isPeeking, setIsPeeking] = useState(false);
  const [message, setMessage] = useState("");
  const lineRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!enabled) return;
    setIsRevealed(false);
    setIsPeeking(false);
    setMessage("");
    if (isByHeartLevel(forcedLevel)) {
      setRecord({ level: forcedLevel, nextReview: null, ratedDay: null });
    } else {
      setRecord((uid && loadByHeart(uid)[String(BY_HEART_PROOF_DUA_ID)]) || EMPTY_RECORD);
    }
  }, [enabled, uid, forcedLevel, dua?.id]);

  const tokens = useMemo(() => (enabled && dua ? tokenizeArabic(dua.arabic) : []), [enabled, dua]);
  // Meanings come from the dua's own content, and only when they line up word for word.
  const words = dua?.words;
  const wordsAligned =
    words !== undefined &&
    tokens.length === words.length &&
    tokens.every((t, i) => t.core.normalize("NFC") === words[i].ar.normalize("NFC"));

  const hidden = useMemo(
    () =>
      new Set(isRevealed || isPeeking ? [] : hiddenWordIndices(tokens.length, BY_HEART_PROOF_DUA_ID, record.level)),
    [tokens.length, record.level, isRevealed, isPeeking],
  );

  const rate = useCallback(
    (rating: ByHeartRating) => {
      const { record: next, outcome } = applyRating(record, rating);
      setRecord(next);
      if (uid && next !== record) saveByHeartRecord(uid, String(BY_HEART_PROOF_DUA_ID), next);
      if (rating === "show") {
        setIsRevealed(true);
        setMessage("All words shown");
        lineRef.current?.focus();
        return;
      }
      setIsRevealed(false);
      const when = next.nextReview ? weekdayName(next.nextReview) : "";
      if (outcome === "promoted" && next.level === 5) setMessage(`Known by heart. Next check on ${when}.`);
      else if (outcome === "promoted") setMessage(`Well done. Next step on ${when}.`);
      else if (outcome === "maintained") setMessage(`Still known by heart. Next check on ${when}.`);
      else setMessage(`Well done. Your next step is on ${when}.`);
    },
    [record, uid],
  );

  if (!enabled || tokens.length === 0) return null;

  return {
    tokens,
    hidden,
    level: record.level,
    visibility: visibilityFor(record.level),
    isRevealed,
    isPeeking,
    setPeeking: setIsPeeking,
    rate,
    message,
    lineRef,
    words: wordsAligned ? words : undefined,
    wordsUnreviewed: dua?.wordsReviewStatus !== "reviewed",
  };
}

export type ByHeartProofState = NonNullable<ReturnType<typeof useByHeartProof>>;
