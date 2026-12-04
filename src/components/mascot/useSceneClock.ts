// useSceneClock.ts: ONE clock per scene, on requestAnimationFrame.
//
// The clock only runs while the scene can be seen. It stops (the frame request is cancelled,
// not just ignored) when:
//   - the scene is scrolled off screen (IntersectionObserver);
//   - the tab is hidden (Page Visibility);
//   - the person asked for reduced motion (then the scene shows its still frame);
//   - a frozen time is given (previews, tests, renders).
// When it comes back it continues from where it stopped, so nothing jumps. It calls `onFrame`
// with the elapsed time and never touches React state per frame.
import { useEffect, useRef, useState, type RefObject } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";

/** True when the person asked the system for less motion. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(REDUCED).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(REDUCED);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

interface SceneClockOptions {
  /** The element to watch: the clock only runs while it is on screen. */
  target: RefObject<Element>;
  /** A fixed elapsed time. When set, the clock never runs. */
  frozenAt?: number;
  /** The elapsed time of the still frame, shown with reduced motion. */
  stillMs: number;
  /** Draws one frame. Called outside React's render. */
  onFrame: (elapsedMs: number) => void;
}

/** Runs the scene's clock. Returns whether it is running, for the `data-live` attribute. */
export function useSceneClock({ target, frozenAt, stillMs, onFrame }: SceneClockOptions): boolean {
  const reduced = usePrefersReducedMotion();
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(
    () => typeof document === "undefined" || document.visibilityState === "visible",
  );
  const elapsed = useRef(0);
  const draw = useRef(onFrame);
  draw.current = onFrame;

  useEffect(() => {
    const el = target.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [target]);

  useEffect(() => {
    const onChange = () => setPageVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  const frozen = frozenAt !== undefined;
  const live = !frozen && !reduced && inView && pageVisible;

  useEffect(() => {
    if (frozenAt !== undefined) {
      draw.current(frozenAt);
      return;
    }
    if (reduced) {
      draw.current(stillMs);
      return;
    }
    if (!live) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // A long gap (a throttled tab) counts as one frame, so the scene never leaps ahead.
      elapsed.current += Math.min(now - last, 100);
      last = now;
      draw.current(elapsed.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, reduced, frozenAt, stillMs]);

  return live;
}
