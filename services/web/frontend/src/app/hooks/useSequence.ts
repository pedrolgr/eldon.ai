import { useEffect, useRef, useState } from "react";

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Steps through a scene while it is on screen, each step lasting its own time.
 * Without motion it rests on the last step, so that step must tell the whole story.
 * `durations` has to be a constant defined outside the component.
 */
export function useSequence<T extends Element>(durations: readonly number[], { loop = true, threshold = 0.4 } = {}) {
  const ref = useRef<T>(null);
  const last = durations.length - 1;
  const [index, setIndex] = useState(() => (prefersReducedMotion() ? last : 0));
  const [isVisible, setIsVisible] = useState(false);
  const isRunning = isVisible && !prefersReducedMotion();

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting), { threshold });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [threshold]);

  useEffect(() => {
    if (!isRunning || (!loop && index === last)) return;
    const timer = window.setTimeout(() => setIndex(index === last ? 0 : index + 1), durations[index]);
    return () => window.clearTimeout(timer);
  }, [durations, index, isRunning, last, loop]);

  return [ref, index, isRunning] as const;
}
