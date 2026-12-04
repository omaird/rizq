import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloudOff } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getItems, isBlocked, outboxVersion, subscribeOutbox } from "@/lib/outbox";
import { isPaused, subscribeQuota } from "@/lib/quotaGuard";
import { cn } from "@/lib/utils";

/** How long a completion may wait before the notice shows. */
const PENDING_NOTICE_MS = 60 * 1000;

/**
 * A small notice above the bottom bar: shown when cloud calls are paused (the
 * free daily quota is used up), when the rules refused a save, or when a
 * completion has waited more than a minute. Nothing is lost silently.
 */
export function SyncStatusBanner() {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const outboxTick = useSyncExternalStore(subscribeOutbox, outboxVersion, outboxVersion);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15 * 1000);
    const unsubscribe = subscribeQuota(() => setNow(Date.now()));
    return () => {
      clearInterval(id);
      unsubscribe();
    };
  }, []);

  void outboxTick;
  const items = uid ? getItems(uid) : [];
  const oldest = items.reduce((min, i) => Math.min(min, i.at), Infinity);
  const waiting = items.length > 0 && now - oldest > PENDING_NOTICE_MS;
  const blocked = uid ? isBlocked(uid) : false;
  const show = !!uid && (isPaused(now) || waiting || blocked);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.25 }}
          role="status"
          aria-live="polite"
          className="fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 pointer-events-none"
        >
          <div
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-btn shadow-soft text-sm",
              "bg-secondary text-foreground",
            )}
          >
            <CloudOff className="h-4 w-4 text-muted-foreground" aria-hidden />
            <span>
              {blocked
                ? "Saved on this device. The cloud refused the save; it will try again."
                : "Saved on this device. Syncing when the connection is back."}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
