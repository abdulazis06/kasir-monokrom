"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, LucideIcon } from "lucide-react";

export interface GlassCategoryItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface GlassCategoryStripProps {
  items: GlassCategoryItem[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
}

/**
 * Horizontally scrollable borderless frosted Liquid Glass category strip:
 * - Supports touch swipe, desktop mouse-wheel horizontal scroll, click-and-drag panning,
 *   and floating glass Left/Right chevron controls with soft edge fade masks so items
 *   never appear awkwardly clipped or unreachable.
 */
export function GlassCategoryStrip({
  items,
  activeId,
  onSelect,
  className,
}: GlassCategoryStripProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const dragState = useRef({
    down: false,
    dragging: false,
    startX: 0,
    startScrollLeft: 0,
    suppressClickUntil: 0,
  });

  const updateScrollEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    updateScrollEdges();
    const el = scrollerRef.current;
    if (!el) return;

    const ro = new ResizeObserver(updateScrollEdges);
    ro.observe(el);
    return () => ro.disconnect();
  }, [items, updateScrollEdges]);

  const scrollByAmount = (delta: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el) return;
    if (el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
      updateScrollEdges();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    dragState.current = {
      down: true,
      dragging: false,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      suppressClickUntil: dragState.current.suppressClickUntil,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragState.current;
    if (!st.down) return;
    const dx = e.clientX - st.startX;
    if (!st.dragging && Math.abs(dx) >= 6) {
      st.dragging = true;
    }
    if (!st.dragging) return;
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollLeft = st.startScrollLeft - dx;
    updateScrollEdges();
  };

  const endDrag = () => {
    const st = dragState.current;
    if (!st.down) return;
    if (st.dragging) {
      st.suppressClickUntil = performance.now() + 180;
    }
    st.down = false;
    st.dragging = false;
  };

  return (
    <div className={`relative flex shrink-0 items-center ${className ?? ""}`}>
      {canLeft && (
        <button
          type="button"
          onClick={() => scrollByAmount(-240)}
          aria-label="Geser kategori ke kiri"
          className="floating-glass absolute left-0 z-20 flex h-8 w-8 items-center justify-center rounded-full text-white/90 !shadow-[0_2px_8px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.14)] transition-transform hover:scale-105 hover:text-white active:scale-95"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.9} />
        </button>
      )}

      <div
        ref={scrollerRef}
        onScroll={updateScrollEdges}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
        className={`no-scrollbar -my-1 flex w-full select-none items-center gap-2 overflow-x-auto py-2.5 ${
          canLeft ? "pl-10" : ""
        } ${canRight ? "pr-10" : ""} ${
          canLeft || canRight ? "cursor-grab active:cursor-grabbing" : ""
        }`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={(e) => {
                if (performance.now() < dragState.current.suppressClickUntil) {
                  return;
                }
                onSelect(item.id);
                e.currentTarget.scrollIntoView({
                  behavior: "smooth",
                  inline: "nearest",
                  block: "nearest",
                });
              }}
              className={`flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-xs transition-[color,transform,background-color,box-shadow] duration-150 active:scale-[0.97] ${
                active
                  ? "floating-glass-active font-semibold text-white !shadow-[0_2px_8px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.26)]"
                  : "floating-glass font-medium text-white/75 !shadow-[0_2px_6px_rgba(0,0,0,0.20),inset_0_1px_0_rgba(255,255,255,0.10)] hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={active ? 1.9 : 1.6} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {canRight && (
        <button
          type="button"
          onClick={() => scrollByAmount(240)}
          aria-label="Geser kategori ke kanan"
          className="floating-glass absolute right-0 z-20 flex h-8 w-8 items-center justify-center rounded-full text-white/90 !shadow-[0_2px_8px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.14)] transition-transform hover:scale-105 hover:text-white active:scale-95"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.9} />
        </button>
      )}
    </div>
  );
}
