import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CONTENT_QUERY_KEYS, syncContent } from "@/lib/contentStore";

/**
 * Once per mount, check `meta/content` (throttled to once per 6 hours inside
 * `syncContent`) and refresh the content queries if a newer version arrived.
 */
export function useContentSync(enabled: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    syncContent().then((changed) => {
      if (cancelled || !changed) return;
      for (const queryKey of CONTENT_QUERY_KEYS) {
        queryClient.invalidateQueries({ queryKey: [...queryKey] });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, queryClient]);
}
