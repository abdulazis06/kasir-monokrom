"use client";

import React from "react";
import { LogOut, LucideIcon } from "lucide-react";
import { LiquidGlassCapsule } from "@/components/ui/LiquidGlassCapsule";
import { BackgroundSwitcher } from "@/components/ui/BackgroundSwitcher";

export interface TopNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface EtherealTopNavProps {
  items: TopNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  userName: string;
  roleLabel: string;
  layoutId?: string;
  rightActions?: React.ReactNode;
  onLogout: () => void;
}

/**
 * Shared Floating Dark Glass Top Navigation —
 * matches the exact clean dark frosted glass blur of .ethereal-card across all elements,
 * with iOS-style sliding magnifying bubble capsule bar.
 */
export function EtherealTopNav({
  items,
  activeId,
  onSelect,
  userName,
  roleLabel,
  rightActions,
  onLogout,
}: EtherealTopNavProps) {
  return (
    <header className="sticky top-0 z-50 w-full bg-gradient-to-b from-[#0a0c12]/25 to-transparent">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2 sm:gap-3 sm:px-6">
        {/* Left: Official Monokrom M-Bean Monogram */}
        <div className="flex items-center gap-2.5">
          <div className="floating-glass flex h-9 w-9 items-center justify-center rounded-xl p-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/monokrom-mark.png"
              alt="Monokrom"
              width={24}
              height={24}
              className="h-6 w-6 select-none object-contain"
            />
          </div>
          <div className="leading-tight">
            <div className="font-display text-sm font-semibold tracking-tight text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
              monokrom
            </div>
            <div className="text-[11px] font-medium text-white/70">{roleLabel}</div>
          </div>
        </div>

        {/* Center: Clean Dark Glass Capsule Bar + Sliding iOS Magnifying Bubble */}
        <LiquidGlassCapsule
          items={items}
          activeId={activeId}
          onSelect={onSelect}
          size="md"
          ariaLabel="Navigasi utama"
          className="order-3 sm:order-none"
        />

        {/* Right: Floating Glass Circular Buttons + User Badge */}
        <div className="flex items-center gap-2">
          {rightActions}

          <div
            title={`${userName} (${roleLabel})`}
            className="floating-glass flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#f59e0b] to-[#fde68a] font-mono text-[10px] font-semibold text-[#1c1306] shadow-sm">
              {userName.slice(0, 2).toUpperCase()}
            </span>
            <span className="hidden text-xs font-medium text-white/90 sm:inline">
              {userName}
            </span>
          </div>

          <BackgroundSwitcher />

          <button
            type="button"
            onClick={onLogout}
            title="Keluar"
            aria-label="Keluar"
            className="floating-glass flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition-colors hover:text-red-300 active:scale-[0.96]"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>
      </div>
    </header>
  );
}
