"use client";

import { useEffect, useRef } from "react";

interface AnimatedCounterProps {
  value: number;
  formatter?: (n: number) => string;
  className?: string;
}

/**
 * Lightweight 220ms cubic-out rAF tween writing directly to textContent.
 * Avoids long spring tails and redundant text invalidations over backdrop-filter glass.
 */
export function AnimatedCounter({
  value,
  formatter = (n) => Math.round(n).toLocaleString("id-ID"),
  className,
}: AnimatedCounterProps) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const formatterRef = useRef(formatter);
  formatterRef.current = formatter;
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    const from = currentRef.current;
    const to = value;
    if (from === to) {
      el.textContent = formatterRef.current(to);
      return;
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      currentRef.current = to;
      el.textContent = formatterRef.current(to);
      return;
    }

    const duration = 220;
    const start = performance.now();
    let rafId = 0;
    let lastText = el.textContent;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (to - from) * eased;
      currentRef.current = next;

      const nextText = formatterRef.current(t >= 1 ? to : next);
      if (nextText !== lastText) {
        el.textContent = nextText;
        lastText = nextText;
      }

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = to;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return (
    <span ref={spanRef} className={`tabular-nums ${className ?? ""}`}>
      {formatter(value)}
    </span>
  );
}
