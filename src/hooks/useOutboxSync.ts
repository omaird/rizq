import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { flush, reconcileOnStart, scheduleFlush } from "@/lib/outbox";
import { isPaused } from "@/lib/quotaGuard";
import { lastSevenDays, useWeekActivity } from "@/hooks/useWeekActivity";

/**
 * Send saved completions: once per sign-in after the start-up check, when the
 * tab is hidden, and when the network comes back. Completions themselves
 * schedule a send 60 seconds after the last one (at most 5 minutes after
 * the first).
 *
 * The start-up check needs this session's week query (it tells which earlier
 * sends arrived), so the first send waits for that query to succeed.
 */
export function useOutboxSync() {
  const { user, profile, applyCompletions, refreshProfile } = useAuth();
  const uid = user?.id ?? null;
  const hasProfile = !!profile && profile.userId === uid && !profile.provisional;
  const provisional = !!profile?.provisional;
  const week = useWeekActivity();
  const startedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!uid || !hasProfile || !week.isSuccess || startedFor.current === uid) return;
    startedFor.current = uid;
    const resend = reconcileOnStart(uid, week.data, lastSevenDays());
    if (resend.length > 0) applyCompletions(resend);
    // A moment later, so the profile with the resent items is the one written.
    scheduleFlush(uid, 500);
  }, [uid, hasProfile, week.isSuccess, week.data, applyCompletions]);

  // A provisional profile (made on the device while the quota was used up)
  // is replaced by a real read once the pause is over.
  useEffect(() => {
    if (!provisional) return;
    const id = setInterval(() => {
      if (!isPaused()) void refreshProfile();
    }, 60 * 1000);
    return () => clearInterval(id);
  }, [provisional, refreshProfile]);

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
