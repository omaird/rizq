import { forwardRef, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { ArabicToken } from "@/lib/arabicWords";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { WordMeaningPopover } from "@/components/byheart/WordMeaningPopover";
import type { DuaWord } from "@/types/dua";

/** House ease-out (src/components/mascot/MOTION.md). */
const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const STAGGER_S = 0.03;
const MAX_STAGGER_S = 0.4;

interface ByHeartTextProps {
  tokens: ArabicToken[];
  hidden: ReadonlySet<number>;
  /** The call site's own Arabic classes, unchanged, so level 0 looks like today. */
  className?: string;
  /** Word data aligned with `tokens`. When given, visible words open their meaning. */
  words?: readonly DuaWord[];
  /** Shows the "Unreviewed draft" label in the meaning card. */
  wordsUnreviewed?: boolean;
}

/**
 * The Arabic line of a dua as separate words. A hidden word keeps its box (so
 * the line never re-wraps) and shows a gold bar of the same width in its place. Screen readers
 * hear "hidden word" instead of the Arabic.
 */
export const ByHeartText = /* @__PURE__ */ forwardRef<HTMLParagraphElement, ByHeartTextProps>(function ByHeartText(
  { tokens, hidden, className, words, wordsUnreviewed = false },
  ref,
) {
  const reduceMotion = useReducedMotion();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Stagger only the words whose state changed, in reading order.
  const previousHidden = useRef<ReadonlySet<number>>(hidden);
  const changed = tokens.filter((t) => previousHidden.current.has(t.index) !== hidden.has(t.index)).map((t) => t.index);
  useEffect(() => {
    previousHidden.current = hidden;
  }, [hidden]);

  const visibleIndices = tokens.filter((t) => !hidden.has(t.index)).map((t) => t.index);
  const interactive = Boolean(words && words.length === tokens.length);

  // Keep the roving tab stop on a visible word.
  useEffect(() => {
    if (visibleIndices.length > 0 && !visibleIndices.includes(activeIndex)) setActiveIndex(visibleIndices[0]);
    if (openIndex !== null && hidden.has(openIndex)) setOpenIndex(null);
  }, [visibleIndices, activeIndex, openIndex, hidden]);

  const focusWord = (index: number) => {
    setActiveIndex(index);
    buttonRefs.current[index]?.focus();
  };

  const onWordKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const at = visibleIndices.indexOf(index);
    let target: number | undefined;
    // The line is right to left: Left is the next word, Right the previous one.
    if (e.key === "ArrowLeft") target = visibleIndices[Math.min(at + 1, visibleIndices.length - 1)];
    else if (e.key === "ArrowRight") target = visibleIndices[Math.max(at - 1, 0)];
    else if (e.key === "Home") target = visibleIndices[0];
    else if (e.key === "End") target = visibleIndices[visibleIndices.length - 1];
    if (target === undefined) return;
    e.preventDefault();
    focusWord(target);
  };

  return (
    <p ref={ref} dir="rtl" lang="ar" tabIndex={-1} // Plain join, not cn(): tailwind-merge would drop `text-arabic` next to `text-3xl`.
      className={["outline-none", className].filter(Boolean).join(" ")} data-byheart-line="">
      {tokens.map((token, position) => {
        const isHidden = hidden.has(token.index);
        const order = Math.max(0, changed.indexOf(token.index));
        const delay = Math.min(order * STAGGER_S, MAX_STAGGER_S);
        const wordTransition = reduceMotion ? { duration: 0 } : { duration: 0.32, ease: EASE_OUT, delay };
        const barTransition = reduceMotion
          ? { duration: 0 }
          : isHidden
            ? { duration: 0.24, ease: EASE_OUT, delay: delay + 0.12 }
            : { duration: 0.16, ease: EASE_OUT, delay };

        const word = words?.[token.index];
        const hasButton = interactive && word !== undefined && !isHidden;

        const box = (
          <span data-word-index={token.index} className="relative inline-block align-baseline">
            <motion.span
              // With a word button, the button carries the label instead.
              aria-hidden={isHidden || hasButton || undefined}
              className="inline-block"
              initial={false}
              animate={{ opacity: isHidden ? 0 : 1, scale: isHidden ? 0.6 : 1 }}
              transition={wordTransition}
            >
              {token.core}
            </motion.span>
            <motion.span
              aria-hidden
              // A gold bar exactly as wide as the word box, 40% of the line height, centred.
              className="pointer-events-none absolute inset-x-0 top-[30%] h-[40%] rounded-full bg-[hsl(var(--byheart-bar))]"
              initial={false}
              animate={{ opacity: isHidden ? 1 : 0, scale: isHidden ? 1 : 0.9 }}
              transition={barTransition}
            />
            {isHidden && (
              <span className="sr-only" lang="en">
                hidden word
              </span>
            )}
            {hasButton && (
              <Popover
                open={openIndex === token.index}
                onOpenChange={(open) => setOpenIndex(open ? token.index : null)}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    ref={(el) => (buttonRefs.current[token.index] = el)}
                    tabIndex={activeIndex === token.index ? 0 : -1}
                    aria-label={`${word.tr}. Shows meaning`}
                    className="absolute inset-0 rounded-md outline-none transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-primary/10"
                    onClick={(e: MouseEvent) => {
                      // The card counts a repetition on any click: never let a word click reach it.
                      e.stopPropagation();
                      setActiveIndex(token.index);
                    }}
                    onKeyDown={(e) => onWordKeyDown(e, token.index)}
                  />
                </PopoverTrigger>
                <WordMeaningPopover word={word} unreviewed={wordsUnreviewed} onClose={() => setOpenIndex(null)} />
              </Popover>
            )}
          </span>
        );

        return (
          <span key={token.index}>
            {box}
            {token.trailing}
            {position < tokens.length - 1 ? " " : null}
          </span>
        );
      })}
    </p>
  );
});
