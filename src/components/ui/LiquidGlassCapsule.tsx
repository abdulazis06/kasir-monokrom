"use client";

import React, {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { LucideIcon } from "lucide-react";
import {
  createCrossBrowserOpticalLens,
  type CrossBrowserOpticalLensHandle,
} from "@/lib/liquidGlass";

export interface LiquidCapsuleItem {
  id: string;
  label: string;
  icon?: LucideIcon;
}

interface LiquidGlassCapsuleProps {
  items: LiquidCapsuleItem[];
  activeId: string;
  onSelect: (id: string) => void;
  size?: "md" | "sm";
  className?: string;
  ariaLabel?: string;
}

/**
 * Cross-Browser (Firefox + Safari + Chrome) Apple iOS 26/27 Liquid Glass Capsule Bar:
 * - Outer track uses `.floating-glass` with zero `overflow` ancestors so background charts blur cleanly.
 * - Sliding droplet uses a counter-translated magnified inner replica driven by standard CSS `filter: url(#...)`
 *   (`filterUnits="userSpaceOnUse"` Snell's Law SDF + RGB dispersion), working 100% in Firefox, Safari, and Chrome
 *   with razor-sharp magnified icons/text in the center and curved optical refraction at the 360° rim.
 * - Continuous `dt`-integrated critically-damped spring physics + `startTransition` for 120fps silky glide.
 */
export function LiquidGlassCapsule({
  items,
  activeId,
  onSelect,
  size = "md",
  className,
  ariaLabel,
}: LiquidGlassCapsuleProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const restPillRef = useRef<HTMLDivElement>(null);
  const buttonsLayerRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const bubbleBodyRef = useRef<HTMLDivElement>(null);
  const bubbleSheenRef = useRef<HTMLDivElement>(null);
  const filterViewportRef = useRef<HTMLDivElement>(null);
  const replicaStageRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const lensHandleRef = useRef<CrossBrowserOpticalLensHandle | null>(null);

  const [optimisticId, setOptimisticId] = useState(activeId);
  const [scrubId, setScrubId] = useState<string | null>(null);

  useEffect(() => {
    setOptimisticId(activeId);
  }, [activeId]);

  const visualActiveId = scrubId ?? optimisticId;
  const visualActiveIdRef = useRef(visualActiveId);
  visualActiveIdRef.current = visualActiveId;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const animRef = useRef({
    x: 0,
    vx: 0,
    tx: 0,
    w: 0,
    vw: 0,
    tw: 0,
    stageW: 0,
    stageH: 0,
    fluid: 0,
    vFluid: 0,
    tFluid: 0,
    fluidHoldUntil: 0,
    dragging: false,
    initialized: false,
    rafId: 0,
    lastFrameTs: 0,
    lastStageW: 0,
  });

  const dragRef = useRef({
    pointerId: -1,
    down: false,
    active: false,
    startX: 0,
    grabOffsetX: 0,
    suppressClickUntil: 0,
  });

  useEffect(() => {
    const filterEl = filterViewportRef.current;
    if (!filterEl) return;

    const handle = createCrossBrowserOpticalLens({
      maxScale: 22,
      bezelRatio: 0.42,
      ior: 1.52,
    });
    lensHandleRef.current = handle;
    filterEl.style.filter = `url(#${handle.filterId})`;

    return () => {
      lensHandleRef.current = null;
      filterEl.style.filter = "";
      handle.destroy();
    };
  }, []);

  const commitSelect = useCallback((nextId: string) => {
    setOptimisticId(nextId);
    if (nextId !== activeId) {
      startTransition(() => {
        onSelectRef.current(nextId);
      });
    }
  }, [activeId]);

  const renderFrame = useCallback(() => {
    const stageEl = stageRef.current;
    const restEl = restPillRef.current;
    const buttonsEl = buttonsLayerRef.current;
    const bubbleEl = bubbleRef.current;
    const bodyEl = bubbleBodyRef.current;
    const sheenEl = bubbleSheenRef.current;
    const replicaEl = replicaStageRef.current;
    if (!stageEl || !restEl || !buttonsEl || !bubbleEl || !bodyEl || !sheenEl || !replicaEl) {
      return;
    }

    const st = animRef.current;
    const stageW = st.stageW || stageEl.offsetWidth || 320;
    const stageH = st.stageH || stageEl.offsetHeight || 44;
    const baseH = Math.max(24, stageH - 8);
    const fl = Math.max(0, Math.min(1.1, st.fluid));

    // Smooth cross-dissolve between resting active cushion and 3D transparent optical water droplet
    const dropletAlpha = Math.min(1, Math.pow(Math.min(1, fl * 1.2), 0.85));
    restEl.style.width = `${Math.max(24, st.w).toFixed(2)}px`;
    restEl.style.transform = `translate3d(${st.x.toFixed(2)}px, 0, 0)`;
    restEl.style.opacity = (1 - dropletAlpha * 0.94).toFixed(3);

    if (fl <= 0.004) {
      bubbleEl.style.visibility = "hidden";
      buttonsEl.style.clipPath = "none";
      lensHandleRef.current?.setFluid(0);
      return;
    }

    // True circular-capped capsule dimensions (expands smoothly in pixel width/height + fluid velocity stretch)
    const velPxPerSec = Math.abs(st.vx);
    const velStretchX = Math.min(velPxPerSec / 60, 11) * Math.min(1, fl * 1.35);
    const swellX = fl * 16 + velStretchX;
    const swellY = fl * (size === "sm" ? 12 : 14) - velStretchX * 0.2;

    const bubbleW = Math.max(28, st.w + swellX);
    const bubbleH = Math.max(24, baseH + swellY);
    const bubbleX = st.x - swellX * 0.5;
    const bubbleY = 4 - swellY * 0.5;

    bubbleEl.style.visibility = "visible";
    bubbleEl.style.width = `${bubbleW.toFixed(1)}px`;
    bubbleEl.style.height = `${bubbleH.toFixed(1)}px`;
    bubbleEl.style.transform = `translate3d(${bubbleX.toFixed(2)}px, ${bubbleY.toFixed(2)}px, 0)`;
    bodyEl.style.opacity = dropletAlpha.toFixed(3);
    sheenEl.style.opacity = dropletAlpha.toFixed(3);

    // Cut an exact synchronous vector capsule hole out of Layer 3 unmagnified buttons so the droplet stays 100% transparent glass
    const pad = 24;
    const hx = bubbleX + 0.35;
    const hy = bubbleY + 0.35;
    const hw = Math.max(4, bubbleW - 0.7);
    const hh = Math.max(4, bubbleH - 0.7);
    const r = Math.min(hw, hh) * 0.5;
    const xL = (hx + r).toFixed(2);
    const xR = (hx + hw - r).toFixed(2);
    const yT = hy.toFixed(2);
    const yB = (hy + hh).toFixed(2);
    const rr = r.toFixed(2);
    const wPad = stageW + pad;
    const hPad = stageH + pad;
    buttonsEl.style.clipPath = `path("M -${pad} -${pad} L ${wPad} -${pad} L ${wPad} ${hPad} L -${pad} ${hPad} Z M ${xL} ${yT} A ${rr} ${rr} 0 0 0 ${xL} ${yB} L ${xR} ${yB} A ${rr} ${rr} 0 0 0 ${xR} ${yT} Z")`;

    // Update single-pass colorless Snell refraction scale (zero geometry rebuild per frame!)
    lensHandleRef.current?.setFluid(fl);

    // Exact 1:1 counter-translation + 1.20x optical center magnification centered on (cx, cy)
    const cx = bubbleX + bubbleW * 0.5;
    const cy = stageH * 0.5;
    const mag = 1 + 0.2 * Math.min(1, fl);

    if (replicaEl.dataset.sw !== String(stageW)) {
      replicaEl.dataset.sw = String(stageW);
      replicaEl.style.width = `${stageW}px`;
    }
    if (replicaEl.dataset.sh !== String(stageH)) {
      replicaEl.dataset.sh = String(stageH);
      replicaEl.style.height = `${stageH}px`;
    }
    replicaEl.style.transformOrigin = `${cx.toFixed(2)}px ${cy.toFixed(2)}px`;
    replicaEl.style.transform = `translate3d(${(bubbleW * 0.5 - cx).toFixed(2)}px, ${(
      bubbleH * 0.5 - cy
    ).toFixed(2)}px, 0) scale(${mag.toFixed(4)})`;
  }, [size]);

  const stepSpring = (
    pos: number,
    vel: number,
    target: number,
    omega: number,
    zeta: number,
    dt: number
  ): [number, number] => {
    // 2 sub-steps of semi-implicit Euler for unconditional stability across 60Hz..240Hz
    const h = dt * 0.5;
    let p = pos;
    let v = vel;
    for (let i = 0; i < 2; i++) {
      const accel = -omega * omega * (p - target) - 2 * zeta * omega * v;
      v += accel * h;
      p += v * h;
    }
    return [p, v];
  };

  const tick = useCallback(
    (now: number) => {
      const st = animRef.current;
      const rawDt = st.lastFrameTs ? (now - st.lastFrameTs) / 1000 : 1 / 60;
      st.lastFrameTs = now;
      const dt = Math.min(0.032, Math.max(0.001, rawDt));

      // Critically-damped viscous liquid spring: zero overshoot wobble, luxurious silky iOS glide
      const posOmega = st.dragging ? 28 : 11.8;
      const posZeta = st.dragging ? 0.98 : 1.0;
      [st.x, st.vx] = stepSpring(st.x, st.vx, st.tx, posOmega, posZeta, dt);
      [st.w, st.vw] = stepSpring(st.w, st.vw, st.tw, 14.5, 1.0, dt);

      const dist = Math.abs(st.tx - st.x);
      if (
        !st.dragging &&
        now >= st.fluidHoldUntil &&
        dist < 16 &&
        Math.abs(st.vx) < 95
      ) {
        st.tFluid = 0;
      }

      const flOmega = st.tFluid > st.fluid ? 22 : 12.5;
      const flZeta = st.tFluid > st.fluid ? 0.94 : 1.0;
      [st.fluid, st.vFluid] = stepSpring(
        st.fluid,
        st.vFluid,
        st.tFluid,
        flOmega,
        flZeta,
        dt
      );
      st.fluid = Math.max(0, Math.min(1.1, st.fluid));

      renderFrame();

      const settled =
        !st.dragging &&
        dist < 0.2 &&
        Math.abs(st.vx) < 1.8 &&
        Math.abs(st.tw - st.w) < 0.25 &&
        Math.abs(st.vw) < 1.8 &&
        st.fluid < 0.004 &&
        Math.abs(st.vFluid) < 0.04;

      if (settled) {
        st.x = st.tx;
        st.vx = 0;
        st.w = st.tw;
        st.vw = 0;
        st.fluid = 0;
        st.vFluid = 0;
        st.lastFrameTs = 0;
        renderFrame();
        st.rafId = 0;
        return;
      }

      st.rafId = requestAnimationFrame(tick);
    },
    [renderFrame]
  );

  const startLoop = useCallback(() => {
    const st = animRef.current;
    if (!st.rafId) {
      st.lastFrameTs = performance.now();
      st.rafId = requestAnimationFrame(tick);
    }
  }, [tick]);

  const moveToId = useCallback(
    (targetId: string, snap: boolean) => {
      const stageEl = stageRef.current;
      const btn = buttonRefs.current.get(targetId);
      const restEl = restPillRef.current;
      if (!stageEl || !btn || !restEl) return;

      const targetX = btn.offsetLeft;
      const targetW = btn.offsetWidth;
      if (!targetW) return;

      const st = animRef.current;
      st.stageW = stageEl.offsetWidth;
      st.stageH = stageEl.offsetHeight;
      const prevTx = st.tx;
      st.tx = targetX;
      st.tw = targetW;

      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      if (snap || !st.initialized || reducedMotion) {
        if (st.rafId) {
          cancelAnimationFrame(st.rafId);
          st.rafId = 0;
        }
        st.x = targetX;
        st.vx = 0;
        st.w = targetW;
        st.vw = 0;
        st.fluid = 0;
        st.vFluid = 0;
        st.tFluid = 0;
        st.lastFrameTs = 0;
        st.initialized = true;
        renderFrame();
      } else {
        if (Math.abs(targetX - prevTx) > 2) {
          st.tFluid = 1;
          st.fluidHoldUntil = performance.now() + 230;
        }
        startLoop();
      }
    },
    [renderFrame, startLoop]
  );

  useLayoutEffect(() => {
    if (animRef.current.dragging) return;
    moveToId(optimisticId, false);
  }, [optimisticId, items, moveToId]);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const ro = new ResizeObserver(() => {
      const nextW = Math.round(stageEl.offsetWidth);
      const st = animRef.current;
      if (!nextW || st.dragging) return;
      st.stageW = stageEl.offsetWidth;
      st.stageH = stageEl.offsetHeight;
      if (st.lastStageW === 0) {
        st.lastStageW = nextW;
        if (!st.initialized) moveToId(visualActiveIdRef.current, true);
        return;
      }
      if (Math.abs(nextW - st.lastStageW) > 1) {
        st.lastStageW = nextW;
        moveToId(visualActiveIdRef.current, true);
      }
    });
    ro.observe(stageEl);

    let mounted = true;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!mounted || animRef.current.dragging || animRef.current.rafId) return;
        moveToId(visualActiveIdRef.current, true);
      });
    }

    return () => {
      mounted = false;
      ro.disconnect();
      if (animRef.current.rafId) {
        cancelAnimationFrame(animRef.current.rafId);
        animRef.current.rafId = 0;
      }
    };
  }, [moveToId]);

  const findNearestTab = useCallback(
    (lensCenterX: number): { id: string; btn: HTMLButtonElement } | null => {
      let best: { id: string; btn: HTMLButtonElement } | null = null;
      let bestDist = Infinity;
      for (const [id, btn] of buttonRefs.current.entries()) {
        const center = btn.offsetLeft + btn.offsetWidth * 0.5;
        const d = Math.abs(center - lensCenterX);
        if (d < bestDist) {
          bestDist = d;
          best = { id, btn };
        }
      }
      return best;
    },
    []
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const stageRect = stageEl.getBoundingClientRect();
    const pointerLocalX = e.clientX - stageRect.left;
    const st = animRef.current;
    st.stageW = stageEl.offsetWidth;
    st.stageH = stageEl.offsetHeight;

    const insideLens = pointerLocalX >= st.x - 8 && pointerLocalX <= st.x + st.w + 8;
    dragRef.current = {
      pointerId: e.pointerId,
      down: true,
      active: false,
      startX: e.clientX,
      grabOffsetX: insideLens ? pointerLocalX - st.x : st.w * 0.5,
      suppressClickUntil: dragRef.current.suppressClickUntil,
    };

    // Tactile iOS press response: pressing on the active pill gently blooms the liquid lens
    if (insideLens) {
      st.tFluid = 0.85;
      startLoop();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const drag = dragRef.current;
    if (!drag.down || drag.pointerId !== e.pointerId) return;

    if (!drag.active && Math.abs(e.clientX - drag.startX) >= 4) {
      drag.active = true;
      animRef.current.dragging = true;
      animRef.current.tFluid = 1.0;
      try {
        stageEl.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic pointer events
      }
    }

    if (!drag.active) return;

    const stageRect = stageEl.getBoundingClientRect();
    const localX = e.clientX - stageRect.left;
    const st = animRef.current;
    const minX = 4;
    const maxX = Math.max(minX, stageEl.offsetWidth - st.w - 4);
    const nextX = Math.min(maxX, Math.max(minX, localX - drag.grabOffsetX));

    st.tx = nextX;
    const nearest = findNearestTab(nextX + st.w * 0.5);
    if (nearest) {
      st.tw = nearest.btn.offsetWidth;
      setScrubId((prev) => (prev === nearest.id ? prev : nearest.id));
    }
    startLoop();
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.down || drag.pointerId !== e.pointerId) return;
    const wasDragging = drag.active;
    drag.down = false;
    drag.active = false;
    drag.pointerId = -1;

    const stageEl = stageRef.current;
    if (stageEl?.hasPointerCapture?.(e.pointerId)) {
      try {
        stageEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    const st = animRef.current;
    if (!wasDragging) {
      // Release tactile press bloom smoothly if no tab switch happened
      if (Math.abs(st.tx - st.x) <= 2) {
        st.tFluid = 0;
        startLoop();
      }
      return;
    }

    drag.suppressClickUntil = performance.now() + 240;
    st.dragging = false;
    const nearest = findNearestTab(st.x + st.w * 0.5);
    setScrubId(null);

    if (nearest) {
      commitSelect(nearest.id);
      moveToId(nearest.id, false);
    } else {
      moveToId(visualActiveIdRef.current, false);
    }
  };

  const btnPaddingClass =
    size === "sm"
      ? "h-8 px-3 text-xs sm:px-3.5"
      : "h-8 px-2 text-[11px] sm:h-9 sm:px-4 sm:text-xs";

  return (
    <div
      ref={stageRef}
      role="tablist"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      className={`relative inline-flex max-w-full select-none items-center rounded-full ${className ?? ""}`}
    >
      {/* Layer 1: Borderless Frosted Glass Bar (identical to Export / Mode Kasir / Owner Monokrom) */}
      <div
        aria-hidden="true"
        className="floating-glass pointer-events-none absolute inset-0 z-0 rounded-full"
      />

      {/* Layer 2: Soft Resting Active Cushion */}
      <div
        ref={restPillRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="lg-capsule-rest pointer-events-none absolute bottom-1 top-1 left-0 z-10 rounded-full"
      />

      {/* Layer 3: Real Clickable Tab Buttons (synchronously vector-cut under active optical droplet) */}
      <div
        ref={buttonsLayerRef}
        style={{ contain: "layout style" }}
        className="relative z-20 flex items-center gap-0.5 p-1 sm:gap-1"
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.id === visualActiveId;
          return (
            <button
              key={item.id}
              ref={(el) => {
                if (el) buttonRefs.current.set(item.id, el);
                else buttonRefs.current.delete(item.id);
              }}
              type="button"
              role="tab"
              aria-selected={item.id === activeId}
              onClick={() => {
                if (performance.now() < dragRef.current.suppressClickUntil) return;
                commitSelect(item.id);
              }}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full font-medium transition-colors duration-150 focus:outline-none sm:gap-1.5 ${btnPaddingClass} ${
                active ? "font-semibold text-white" : "text-white/70 hover:text-white"
              }`}
            >
              {Icon && (
                <Icon
                  className="hidden h-3.5 w-3.5 shrink-0 sm:block"
                  strokeWidth={active ? 1.9 : 1.6}
                />
              )}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Layer 4: 100% Transparent Cross-Browser Optical Liquid Glass Droplet (Firefox + Safari + Chrome) */}
      <div
        ref={bubbleRef}
        aria-hidden="true"
        style={{ visibility: "hidden" }}
        className="lg-capsule-bubble pointer-events-none absolute left-0 top-0 z-30 rounded-full"
      >
        {/* Transparent Water-Clear Glass Body & Soft Elevation Shadow */}
        <div
          ref={bubbleBodyRef}
          style={{ opacity: 0 }}
          className="lg-capsule-bubble-body pointer-events-none absolute inset-0 rounded-full"
        />

        {/* Snell's Law SDF + RGB Dispersion Refracted Viewport (transparent background!) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
          <div ref={filterViewportRef} className="absolute inset-0 bg-transparent">
            <div
              ref={replicaStageRef}
              className="relative flex items-center gap-0.5 rounded-full bg-transparent p-1 sm:gap-1"
            >
              {items.map((item) => {
                const Icon = item.icon;
                const active = item.id === visualActiveId;
                return (
                  <div
                    key={item.id}
                    className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full font-medium sm:gap-1.5 ${btnPaddingClass} ${
                      active ? "font-semibold text-white" : "text-white/80"
                    }`}
                  >
                    {Icon && (
                      <Icon
                        className="hidden h-3.5 w-3.5 shrink-0 sm:block"
                        strokeWidth={active ? 2 : 1.7}
                      />
                    )}
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Borderless 3D Convex Water-Droplet Surface Sheen */}
        <div
          ref={bubbleSheenRef}
          style={{ opacity: 0 }}
          className="lg-capsule-bubble-sheen pointer-events-none absolute inset-0 rounded-full"
        />
      </div>
    </div>
  );
}
