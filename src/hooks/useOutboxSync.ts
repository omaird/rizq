import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { flush, reconcileOnStart } from "@/lib/outbox";
import { lastSevenDays, useWeekActivity } from "@/hooks/useWeekActivity";

/**
 * Send saved completions: once per sign-in after the start-up check, when the
 * tab is hidden, and when the network comes back. Completions themselves
 * schedule a send 3 seconds after the last one.
 *
 * The start-up check needs this session's week query (it tells which earlier
 * sends arrived), so the first send waits for that query to succeed.
 */
export function useOutboxSync() {
  const { user, profile, applyCompletions } = useAuth();
  const uid = user?.id ?? null;
  const hasProfile = !!profile && profile.userId === uid;
  const week = useWeekActivity();
  const startedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!uid || !hasProfile || !week.isSuccess || startedFor.current === uid) return;
    startedFor.current = uid;
    const resend = reconcileOnStart(uid, week.data, lastSevenDays());
    if (resend.length > 0) applyCompletions(resend);
    void flush(uid);
  }, [uid, hasProfile, week.isSuccess, week.data, applyCompletions]);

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
