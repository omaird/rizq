import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { flush, reconcileOnStart } from "@/lib/outbox";

/**
 * Send saved completions: once after sign-in (when the profile is ready),
 * when the tab is hidden, and when the network comes back. Completions
 * themselves schedule a send 3 seconds after the last one.
 */
export function useOutboxSync() {
  const { user, profile } = useAuth();
  const uid = user?.id ?? null;
  const hasProfile = !!profile && profile.userId === uid;
  const startedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!uid || !hasProfile || startedFor.current === uid) return;
    startedFor.current = uid;
    reconcileOnStart(uid);
    void flush(uid);
  }, [uid, hasProfile]);

  useEffect(() => {
    if (!uid) return;
    const onHidden = () => {
      if (document.visibilityState === "hidden") void flush(uid);
    };
    const onOnline = () => void flush(uid);
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("online", onOnline);
    };
  }, [uid]);
}
