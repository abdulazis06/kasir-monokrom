"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Palette } from "lucide-react";
import {
  BACKGROUND_PRESETS,
  BG_PRESET_EVENT,
  BackgroundPresetId,
  DEFAULT_BG_PRESET,
  getStoredBgPreset,
  isValidBgPreset,
  setStoredBgPreset,
} from "@/lib/backgroundTheme";

export function BackgroundSwitcher() {
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState<BackgroundPresetId>(DEFAULT_BG_PRESET);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPreset(getStoredBgPreset());
    const onChange = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      if (isValidBgPreset(next)) setPreset(next);
    };
    window.addEventListener(BG_PRESET_EVENT, onChange);
    return () => window.removeEventListener(BG_PRESET_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleSelect = (next: BackgroundPresetId) => {
    setPreset(next);
    setStoredBgPreset(next);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Ganti tema background"
        aria-label="Ganti tema background"
        aria-expanded={open}
        aria-haspopup="menu"
        className={`floating-glass flex h-9 w-9 items-center justify-center rounded-full transition-colors active:scale-[0.96] ${
          open ? "text-amber-300" : "text-white/80 hover:text-white"
        }`}
      >
        <Palette className="h-4 w-4" strokeWidth={1.6} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Pilihan background"
          className="floating-glass-modal absolute right-0 top-11 z-[70] w-64 rounded-2xl p-2 text-white shadow-2xl"
        >
          <div className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold text-white/55">
            Tema Background
          </div>
          <div className="space-y-1">
            {BACKGROUND_PRESETS.map((opt) => {
              const active = opt.id === preset;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => handleSelect(opt.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                    active
                      ? "bg-white/[0.14] text-white"
                      : "text-white/80 hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    style={{ background: opt.swatchStyle }}
                    className="h-8 w-8 shrink-0 rounded-lg border border-white/20 shadow-inner"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold leading-tight">
                      {opt.label}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-white/55">
                      {opt.description}
                    </span>
                  </span>
                  {active && (
                    <Check
                      className="h-4 w-4 shrink-0 text-amber-400"
                      strokeWidth={2.2}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
