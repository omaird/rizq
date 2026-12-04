import { PopoverContent } from "@/components/ui/popover";
import type { DuaWord } from "@/types/dua";

/**
 * A tap that only closes the meaning card must not count a repetition. Radix
 * closes on pointerdown; the click that follows would land on the practice
 * card. Swallow that one click, unless it lands on a real control.
 */
function swallowNextPlainClick(target: EventTarget | null) {
  if (target instanceof Element && target.closest("button, a, input, [role='button'], [role='tab']")) return;
  const swallow = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener("click", swallow, { capture: true, once: true });
  window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 600);
}

interface WordMeaningPopoverProps {
  word: DuaWord;
  unreviewed: boolean;
  onClose: () => void;
}

/** The meaning card for one Arabic word. Solid card surface: it holds Arabic. */
export function WordMeaningPopover({ word, unreviewed, onClose }: WordMeaningPopoverProps) {
  return (
    <PopoverContent
      side="bottom"
      sideOffset={8}
      collisionPadding={16}
      className="w-auto min-w-[11rem] max-w-[16rem] rounded-islamic border border-primary/15 bg-card p-4 text-center text-foreground shadow-elevated duration-150 motion-reduce:animate-none"
      // React events bubble through portals: keep clicks here away from the card.
      onClick={(e) => e.stopPropagation()}
      // Close on Escape here too: when the card is reopened during its exit
      // animation, Radix's own Escape layer can miss the key.
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
      onPointerDownOutside={(e) => swallowNextPlainClick(e.target)}
      aria-label={`Meaning of ${word.tr}`}
    >
      <p dir="rtl" lang="ar" className="font-arabic text-2xl leading-[1.8]">
        {word.ar}
      </p>
      <p className="mt-1 text-sm italic text-foreground">{word.tr}</p>
      <p className="mt-1 text-base text-foreground">{word.en}</p>
      {unreviewed && (
        <p className="mt-3 inline-block rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          Unreviewed draft
        </p>
      )}
    </PopoverContent>
  );
}
