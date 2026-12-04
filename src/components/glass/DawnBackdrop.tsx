import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const HOST_ID = "dawn-backdrop-root";

interface DawnBackdropProps {
  /** "landing" uses stronger light because no cards cover it. */
  variant?: "app" | "landing";
  /** Draw the star pattern on top of the light. Turn off where the page already draws its own. */
  pattern?: boolean;
  className?: string;
}

/**
 * Finds (or makes) one host element at the very start of <body>.
 * Painting there puts the light above the page's flat cream fill and below
 * all positioned page content, the same slot the per-page pattern div uses.
 */
function useBackdropHost() {
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let element = document.getElementById(HOST_ID);
    if (!element) {
      element = document.createElement("div");
      element.id = HOST_ID;
      document.body.prepend(element);
    }
    setHost(element);
  }, []);

  return host;
}

/**
 * Slow "dawn light" behind the app so sand glass has colour to pick up.
 * Radial gradients only (no filter), transform-only drift, still under reduced motion.
 */
export function DawnBackdrop({ variant = "app", pattern = true, className }: DawnBackdropProps) {
  const host = useBackdropHost();
  if (!host) return null;

  return createPortal(
    <div
      aria-hidden="true"
      data-dawn-backdrop={variant}
      className={cn(
        "fixed inset-0 overflow-hidden pointer-events-none",
        variant === "landing" && "dawn-landing",
        className
      )}
    >
      <div data-dawn-blob className="dawn-blob dawn-blob-sand animate-dawn-drift-a motion-reduce:animate-none" />
      <div data-dawn-blob className="dawn-blob dawn-blob-gold animate-dawn-drift-b motion-reduce:animate-none" />
      <div data-dawn-blob className="dawn-blob dawn-blob-light animate-dawn-drift-c motion-reduce:animate-none" />
      {pattern && <div className="absolute inset-0 islamic-pattern opacity-30" />}
    </div>,
    host
  );
}
