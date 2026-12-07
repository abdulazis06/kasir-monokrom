"use client";

import React, { useEffect, useState } from "react";
import {
  BACKGROUND_PRESETS,
  BG_PRESET_EVENT,
  BG_PRESET_STORAGE_KEY,
  BackgroundPresetId,
  DEFAULT_BG_PRESET,
  getStoredBgPreset,
  isValidBgPreset,
} from "@/lib/backgroundTheme";

/**
 * Full-bleed sharp high-contrast backdrop switcher engineered for maximum Liquid Glass blur punch:
 * - Default: "sunlit" (Sunlit Travertine & Concrete — crisp architectural light & shadow)
 * - Switchable live via BackgroundSwitcher in EtherealTopNav with localStorage persistence.
 */
export function BackgroundBackdrop() {
  const [preset, setPreset] = useState<BackgroundPresetId>(DEFAULT_BG_PRESET);

  useEffect(() => {
    setPreset(getStoredBgPreset());

    const onCustomChange = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      if (isValidBgPreset(next)) setPreset(next);
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === BG_PRESET_STORAGE_KEY && isValidBgPreset(e.newValue)) {
        setPreset(e.newValue);
      }
    };

    window.addEventListener(BG_PRESET_EVENT, onCustomChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(BG_PRESET_EVENT, onCustomChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const currentOpt =
    BACKGROUND_PRESETS.find((p) => p.id === preset) ?? BACKGROUND_PRESETS[0];

  return (
    <>
      <div
        aria-hidden="true"
        data-bg-preset={preset}
        className="pointer-events-none fixed inset-0 -z-20 overflow-hidden bg-[#1a1c22]"
      >
        {BACKGROUND_PRESETS.map((opt) => {
          const active = opt.id === preset;
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={opt.id}
              src={opt.imageSrc}
              alt=""
              decoding="async"
              fetchPriority={opt.id === DEFAULT_BG_PRESET ? "high" : "low"}
              className={`absolute inset-0 h-full w-full select-none object-cover object-center transition-opacity duration-500 ease-out ${
                active ? "opacity-100" : "opacity-0"
              }`}
            />
          );
        })}
      </div>

      {/* Adaptive Scrim: gentle top-band contrast on bright daylight presets so glass cards pop hard */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 -z-10 transition-opacity duration-500 ${
          currentOpt.isBright ? "bg-scrim-bright" : "bg-scrim"
        }`}
      />
    </>
  );
}
