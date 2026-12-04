import type { QueryClient } from "@tanstack/react-query";
import { doc, increment, serverTimestamp, setDoc } from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import { CONTENT_QUERY_KEYS, syncContent } from "@/lib/contentStore";

/**
 * Raise `meta/content.version` by one. Every client holding an older version
 * downloads the content once at its next check (at most 6 hours later).
 *
 * Each raise makes every iOS client on an older bundle read about 67 docs
 * once, so make admin edits in one sitting.
 */
export async function bumpContentVersion(): Promise<void> {
  await setDoc(
    doc(getDb(), "meta", "content"),
    { version: increment(1), updatedAt: serverTimestamp() },
    { merge: true },
  );
}

/**
 * Call after an admin content write succeeds: raise the version, pull the new
 * content into this browser, and refresh the content queries so the admin sees
 * the edit at once. A failed raise is logged; it never fails the edit.
 */
export async function afterContentEdit(queryClient: QueryClient): Promise<void> {
  try {
    await bumpContentVersion();
  } catch (error) {
    console.warn("Could not raise meta/content.version after an admin edit:", error);
    return;
  }
  const changed = await syncContent({ force: true });
  if (changed) {
    for (const queryKey of CONTENT_QUERY_KEYS) {
      queryClient.invalidateQueries({ queryKey: [...queryKey] });
    }
  }
}
