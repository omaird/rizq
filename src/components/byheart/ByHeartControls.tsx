import type { MouseEvent, PointerEvent } from "react";
import { motion } from "framer-motion";
import { Check, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ByHeartProofState } from "@/components/byheart/useByHeartProof";

const chip =
  "glass-sand-chip rounded-btn h-11 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium text-glass-ink outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/**
 * "I knew it", "Show me" and (when lines are hidden) "Peek". Lives outside
 * the counting card, and still stops every click, so no control can ever
 * count a repetition.
 */
export function ByHeartControls({ state }: { state: ByHeartProofState }) {
  const { level, visibility, isPeeking, setPeeking, rate, message } = state;
  const stop = (e: MouseEvent | PointerEvent) => e.stopPropagation();
  const canPeek = visibility.hideTransliteration;

  return (
    <div className="mt-4" onClick={stop}>
      <div className="flex items-center justify-between px-1 pb-2 text-xs text-muted-foreground">
        <span className="font-medium uppercase tracking-wide">By heart</span>
        <span className="font-mono">Level {level} of 5</span>
      </div>
      <div className="flex gap-2">
        <motion.button
          type="button"
          className={cn(chip, "flex-1")}
          whileTap={{ scale: 0.97 }}
          onClick={(e) => {
            stop(e);
            rate("knew");
          }}
        >
          <Check className="h-4 w-4" aria-hidden />I knew it
        </motion.button>
        <motion.button
          type="button"
          className={cn(chip, "flex-1")}
          whileTap={{ scale: 0.97 }}
          onClick={(e) => {
            stop(e);
            rate("show");
          }}
        >
          <Eye className="h-4 w-4" aria-hidden />
          Show me
        </motion.button>
        {canPeek && (
          // A plain button: motion's keyboard press sends pointer events that would end the peek.
          <button
            type="button"
            aria-pressed={isPeeking}
            className={cn(chip, "transition-transform duration-100 active:scale-[0.97]", isPeeking && "ring-2 ring-primary/40")}
            onPointerDown={(e) => {
              stop(e);
              if (e.pointerType !== "mouse" || e.button === 0) setPeeking(true);
            }}
            onPointerUp={() => setPeeking(false)}
            onPointerLeave={() => setPeeking(false)}
            onPointerCancel={() => setPeeking(false)}
            onClick={(e) => {
              stop(e);
              // Keyboard (Enter or Space) toggles; a pointer press peeks while held.
              if (e.detail === 0) setPeeking(!isPeeking);
            }}
          >
            {isPeeking ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
            Peek
          </button>
        )}
      </div>
      <p aria-live="polite" className="min-h-[1.25rem] pt-2 text-center text-xs text-muted-foreground">
        {message}
      </p>
    </div>
  );
}

/** A quiet stand-in for a hidden transliteration or translation line. */
export function HiddenLine({ label }: { label: string }) {
  return <p className="mb-4 text-sm italic text-muted-foreground/80">{label}</p>;
}
