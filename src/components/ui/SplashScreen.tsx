"use client";

import React, { useEffect, useState } from "react";

const SPLASH_KEY = "monokrom_splash_shown_v1";

/**
 * Native-feel PWA / App Launch Splash Screen:
 * Displays the full Monokrom Coffee Space logo lockup once per session on launch,
 * then smoothly dissolves without blocking subsequent in-app navigation.
 */
export function SplashScreen() {
  const [phase, setPhase] = useState<"hidden" | "show" | "fade">("hidden");

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY)) return;
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // ignore restricted storage
    }

    const prefersReduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    setPhase("show");
    const fadeTimer = setTimeout(
      () => setPhase("fade"),
      prefersReduced ? 220 : 720
    );
    const hideTimer = setTimeout(
      () => setPhase("hidden"),
      prefersReduced ? 420 : 1120
    );

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0b0d14]/92 backdrop-blur-2xl transition-opacity duration-400 ease-out ${
        phase === "fade" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div
        className={`flex flex-col items-center transition-transform duration-500 ease-out ${
          phase === "fade" ? "scale-105" : "scale-100"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/monokrom-logo-full.png"
          alt="Monokrom Coffee Space"
          width={240}
          height={126}
          className="h-auto w-52 select-none drop-shadow-[0_12px_36px_rgba(0,0,0,0.55)] sm:w-64"
        />
        <div className="mt-5 h-0.5 w-16 overflow-hidden rounded-full bg-white/15">
          <div className="h-full w-full origin-left animate-pulse rounded-full bg-amber-400/85" />
        </div>
      </div>
    </div>
  );
}
