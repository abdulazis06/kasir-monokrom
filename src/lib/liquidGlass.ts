"use client";

import { useEffect, useRef } from "react";

/**
 * TypeScript port of deepika-builds/liquid-glass (MIT) + Snell's Law SDF Capsule Lens
 * Apple iOS 26/27 Liquid Glass refraction:
 * - attachLiquidGlass / useLiquidGlass: general-purpose rounded-rect refraction (liquid-glass skill)
 * - attachLiquidCapsuleLens: physics-based Capsule Signed Distance Field + Convex Squircle
 *   + Snell's Law per-pixel displacement map + 3-channel sRGB chromatic dispersion
 *   + 2x supersampled directional dual-light specular rim highlight map.
 */

export interface LiquidGlassOptions {
  scale?: number;        // default -112 (negative = magnifying bulge; -60 subtle .. -180 dramatic)
  chroma?: number;       // default 6 (RGB prism fringe at rim; 0 disables)
  border?: number;       // default 0.07 (neutral interior inset fraction)
  mapBlur?: number;      // default 12 (edge curvature softness in px)
  blur?: number;         // default 3 (backdrop blur inside glass)
  saturate?: number;     // default 1.5
  radius?: number | null;
  fallbackBlur?: number; // default 16
}

export interface LiquidCapsuleLensOptions {
  strength?: number;       // base max displacement in px at rest (default 24)
  chromaRatio?: number;    // RGB dispersion stagger fraction (default 0.16)
  bezelRatio?: number;     // curved bezel width as fraction of min(w,h) (default 0.34)
  ior?: number;            // refractive index of glass (default 1.52)
  blur?: number;           // interior backdrop blur in px (default 0.6)
  saturate?: number;       // backdrop saturation boost (default 1.65)
  brightness?: number;     // subtle optical brightness boost (default 1.08)
  specularOpacity?: number;// directional rim sheen strength 0..1 (default 0.92)
  fallbackBlur?: number;   // Safari/Firefox fallback blur (default 14)
}

export interface LiquidCapsuleLensHandle {
  supported: boolean;
  refresh: () => void;
  setStrength: (multiplier: number) => void;
  destroy: () => void;
}

export interface MagnifyingBubbleHandle {
  supported: boolean;
  refresh: () => void;
  setFluid: (fluid: number) => void;
  destroy: () => void;
}

export interface CrossBrowserOpticalLensHandle {
  filterId: string;
  updateGeometry: (w: number, h: number) => void;
  setFluid: (fluid: number) => void;
  destroy: () => void;
}

const SVG_NS = "http://www.w3.org/2000/svg";
let uid = 0;
let svgDefs: SVGDefsElement | null = null;
let cachedSupported: boolean | null = null;

function isRefractionSupported(): boolean {
  if (cachedSupported !== null) return cachedSupported;
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);
  const isFirefox = /Firefox/.test(ua);
  if (isSafari || isFirefox) {
    cachedSupported = false;
    return false;
  }
  if (!window.CSS?.supports?.("backdrop-filter", "url(#lg)")) {
    cachedSupported = false;
    return false;
  }
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 4;
    c.getContext("2d")?.getImageData(0, 0, 1, 1);
    cachedSupported = true;
    return true;
  } catch {
    cachedSupported = false;
    return false;
  }
}

function ensureDefs(): SVGDefsElement {
  if (svgDefs && document.body.contains(svgDefs)) return svgDefs;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "fixed";
  svg.style.pointerEvents = "none";
  svgDefs = document.createElementNS(SVG_NS, "defs");
  svg.appendChild(svgDefs);
  document.body.appendChild(svg);
  return svgDefs;
}

function makeMap(
  w: number,
  h: number,
  radius: number,
  border: number,
  mapBlur: number
): string {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const gx = ctx.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, "rgb(0,0,0)");
  gx.addColorStop(1, "rgb(255,0,0)");
  ctx.fillStyle = gx;
  ctx.fillRect(0, 0, w, h);

  const gy = ctx.createLinearGradient(0, 0, 0, h);
  gy.addColorStop(0, "rgb(0,0,0)");
  gy.addColorStop(1, "rgb(0,0,255)");
  ctx.globalCompositeOperation = "difference";
  ctx.fillStyle = gy;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = "source-over";
  const inset = border * Math.min(w, h);
  ctx.filter = `blur(${mapBlur}px)`;
  ctx.fillStyle = "rgba(128,128,128,0.93)";
  ctx.beginPath();
  ctx.roundRect(
    inset,
    inset,
    Math.max(w - inset * 2, 2),
    Math.max(h - inset * 2, 2),
    Math.max(radius - inset, 2)
  );
  ctx.fill();
  ctx.filter = "none";
  return canvas.toDataURL();
}

/**
 * Per-pixel Capsule SDF + Convex Squircle + Snell's Law displacement map.
 * - Flat interior (d >= bezel): strictly R=128, G=128 (0% bleed, razor-sharp text)
 * - Curved 360° bezel (0 < d < bezel): physically symmetric Snell refraction normal vector
 */
function makeSnellCapsuleMap(
  w: number,
  h: number,
  bezelRatio: number,
  ior: number
): string {
  const cw = Math.max(4, Math.round(w));
  const ch = Math.max(4, Math.round(h));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(cw, ch);
  const data = img.data;

  const r = Math.min(cw, ch) * 0.5;
  const cxMin = r;
  const cxMax = Math.max(r, cw - r);
  const cy = ch * 0.5;
  const bezel = Math.max(4, Math.min(r * 0.94, bezelRatio * Math.min(cw, ch)));

  // Precompute 1D Snell's Law displacement curve along Convex Squircle surface h(t) = (1 - (1-t)^4)^(1/4)
  const SAMPLES = 256;
  const profile = new Float32Array(SAMPLES);
  const squircleH = (t: number) => {
    const u = 1 - Math.min(1, Math.max(0, t));
    return Math.pow(Math.max(0, 1 - u * u * u * u), 0.25);
  };

  let maxRaw = 1e-5;
  const eps = 1 / SAMPLES;
  for (let i = 0; i < SAMPLES; i++) {
    const t = i / (SAMPLES - 1);
    if (t >= 0.995) {
      profile[i] = 0;
      continue;
    }
    const tLo = Math.max(0.002, t - eps);
    const tHi = Math.min(1, t + eps);
    const hVal = squircleH(t);
    const slope = Math.min(6.5, (squircleH(tHi) - squircleH(tLo)) / (tHi - tLo));
    const theta1 = Math.atan(slope);
    const sinTheta2 = Math.min(0.999, Math.sin(theta1) / ior);
    const theta2 = Math.asin(sinTheta2);
    const disp = (hVal + 0.35) * Math.tan(Math.max(0, theta1 - theta2));
    profile[i] = disp;
    if (disp > maxRaw) maxRaw = disp;
  }
  for (let i = 0; i < SAMPLES; i++) {
    profile[i] /= maxRaw;
  }

  for (let py = 0; py < ch; py++) {
    const y = py + 0.5;
    const dy = y - cy;
    for (let px = 0; px < cw; px++) {
      const x = px + 0.5;
      const sx = x < cxMin ? cxMin : x > cxMax ? cxMax : x;
      const dx = x - sx;
      const distFromSpine = Math.hypot(dx, dy);
      const d = r - distFromSpine;
      const idx4 = (py * cw + px) * 4;

      if (d <= 0 || d >= bezel || distFromSpine < 1e-4) {
        data[idx4] = 128;
        data[idx4 + 1] = 128;
        data[idx4 + 2] = 128;
        data[idx4 + 3] = 255;
      } else {
        const nx = dx / distFromSpine;
        const ny = dy / distFromSpine;
        const pIdx = Math.min(SAMPLES - 1, Math.max(0, Math.round((d / bezel) * (SAMPLES - 1))));
        // Soft 2px outer anti-alias feather prevents harsh rim pixel artifacts
        const edgeFeather = Math.min(1, d / 2.2);
        const mag = profile[pIdx] * edgeFeather;
        // Convex magnifying refraction pushes sample points inward along normal
        data[idx4] = Math.min(255, Math.max(0, Math.round(128 - nx * mag * 127)));
        data[idx4 + 1] = Math.min(255, Math.max(0, Math.round(128 - ny * mag * 127)));
        data[idx4 + 2] = 128;
        data[idx4 + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

/**
 * 2x supersampled directional dual-angle SDF specular rim map (top-left glint + bottom-right bounce).
 * Replaces bulky uniform CSS borders with authentic razor-thin iOS 26/27 curved rim reflections.
 */
function makeCapsuleSpecularMap(w: number, h: number, opacity: number): string {
  const scale = 2;
  const cw = Math.max(8, Math.round(w * scale));
  const ch = Math.max(8, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(cw, ch);
  const data = img.data;

  const r = Math.min(cw, ch) * 0.5;
  const cxMin = r;
  const cxMax = Math.max(r, cw - r);
  const cy = ch * 0.5;
  const rimMaxPx = 4.2 * scale;

  // Dual opposing light vectors (-48 deg top-left primary, +132 deg bottom-right bounce)
  const lx1 = -0.56;
  const ly1 = -0.83;
  const lx2 = 0.56;
  const ly2 = 0.83;

  for (let py = 0; py < ch; py++) {
    const y = py + 0.5;
    const dy = y - cy;
    for (let px = 0; px < cw; px++) {
      const x = px + 0.5;
      const sx = x < cxMin ? cxMin : x > cxMax ? cxMax : x;
      const dx = x - sx;
      const distFromSpine = Math.hypot(dx, dy);
      const d = r - distFromSpine;
      const idx4 = (py * cw + px) * 4;

      if (d <= 0 || d > rimMaxPx || distFromSpine < 1e-4) {
        data[idx4 + 3] = 0;
        continue;
      }

      const dCss = d / scale;
      const nx = dx / distFromSpine;
      const ny = dy / distFromSpine;

      // Sharp Gaussian specular band peaking at ~0.75px inside the outer curved edge
      const sharpRim = Math.exp(-Math.pow((dCss - 0.72) / 0.78, 2));
      const softHalo = Math.exp(-Math.pow((dCss - 1.35) / 1.65, 2)) * 0.28;

      const dot1 = Math.max(0, nx * lx1 + ny * ly1);
      const dot2 = Math.max(0, nx * lx2 + ny * ly2);

      const directional =
        0.1 + 0.86 * Math.pow(dot1, 2.0) + 0.52 * Math.pow(dot2, 2.4);

      const alpha = Math.min(1, (sharpRim + softHalo) * directional * opacity);
      data[idx4] = 255;
      data[idx4 + 1] = 255;
      data[idx4 + 2] = 255;
      data[idx4 + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

function buildFilter(
  id: string,
  scales: number[],
  yChannel: "B" | "G" = "B"
) {
  const filter = document.createElementNS(SVG_NS, "filter");
  filter.setAttribute("id", id);
  filter.setAttribute("x", "0");
  filter.setAttribute("y", "0");
  filter.setAttribute("width", "100%");
  filter.setAttribute("height", "100%");
  // Mandatory sRGB to avoid linearRGB neutral-gray ghosting
  filter.setAttribute("color-interpolation-filters", "sRGB");

  const feImage = document.createElementNS(SVG_NS, "feImage");
  feImage.setAttribute("x", "0");
  feImage.setAttribute("y", "0");
  feImage.setAttribute("result", "map");
  feImage.setAttribute("preserveAspectRatio", "none");
  filter.appendChild(feImage);

  const keep = [
    "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
    "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
    "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
  ];
  const channels: string[] = [];
  const disps: SVGFEDisplacementMapElement[] = [];

  for (let i = 0; i < 3; i++) {
    const disp = document.createElementNS(SVG_NS, "feDisplacementMap");
    disp.setAttribute("in", "SourceGraphic");
    disp.setAttribute("in2", "map");
    disp.setAttribute("scale", String(scales[i]));
    disp.setAttribute("xChannelSelector", "R");
    disp.setAttribute("yChannelSelector", yChannel);
    disp.setAttribute("result", `d${i}`);
    filter.appendChild(disp);
    disps.push(disp);

    const cm = document.createElementNS(SVG_NS, "feColorMatrix");
    cm.setAttribute("in", `d${i}`);
    cm.setAttribute("type", "matrix");
    cm.setAttribute("values", keep[i]);
    cm.setAttribute("result", `c${i}`);
    filter.appendChild(cm);
    channels.push(`c${i}`);
  }

  const blend1 = document.createElementNS(SVG_NS, "feBlend");
  blend1.setAttribute("in", channels[0]);
  blend1.setAttribute("in2", channels[1]);
  blend1.setAttribute("mode", "screen");
  blend1.setAttribute("result", "c01");
  filter.appendChild(blend1);

  const blend2 = document.createElementNS(SVG_NS, "feBlend");
  blend2.setAttribute("in", "c01");
  blend2.setAttribute("in2", channels[2]);
  blend2.setAttribute("mode", "screen");
  filter.appendChild(blend2);

  ensureDefs().appendChild(filter);
  return { filter, feImage, disps };
}

function parseCornerRadius(raw: string, w: number, h: number): number {
  const token = (raw || "0px").trim().split(/\s+/)[0] || "0px";
  const v = parseFloat(token) || 0;
  return token.endsWith("%") ? (v / 100) * Math.min(w, h) : v;
}

function resolveRadius(el: HTMLElement, w: number, h: number, override: number | null): number {
  if (override !== null) return Math.min(Math.max(0, override), Math.min(w, h) / 2);
  const cs = getComputedStyle(el);
  const corners = [
    cs.borderTopLeftRadius,
    cs.borderTopRightRadius,
    cs.borderBottomRightRadius,
    cs.borderBottomLeftRadius,
  ].map((raw) => parseCornerRadius(raw, w, h));
  const avg = corners.reduce((sum, val) => sum + val, 0) / corners.length;
  return Math.min(avg, Math.min(w, h) / 2);
}

export function attachLiquidGlass(el: HTMLElement, opts?: LiquidGlassOptions) {
  if (el.dataset.lgAttached === "1") {
    return { supported: true, refresh: () => {}, destroy: () => {} };
  }
  el.dataset.lgAttached = "1";

  const o = {
    scale: -112,
    chroma: 6,
    border: 0.07,
    mapBlur: 12,
    blur: 3,
    saturate: 1.5,
    radius: null as number | null,
    fallbackBlur: 16,
    ...opts,
  };

  const setBackdrop = (value: string) => {
    el.style.backdropFilter = value;
    (el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      value;
  };

  const applyFrostedFallback = () => {
    setBackdrop(`blur(${o.fallbackBlur}px) saturate(${o.saturate})`);
  };

  if (!isRefractionSupported()) {
    applyFrostedFallback();
    return {
      supported: false,
      refresh: () => {},
      destroy: () => {
        delete el.dataset.lgAttached;
        setBackdrop("");
      },
    };
  }

  const id = `lg-filter-${++uid}`;
  const scales = [o.scale, o.scale + o.chroma, o.scale + 2 * o.chroma];
  const parts = buildFilter(id, scales, "B");

  const refresh = () => {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (!w || !h || w > 840 || h > 840) {
      applyFrostedFallback();
      return;
    }
    const radius = resolveRadius(el, w, h, o.radius);
    const mapUrl = makeMap(w, h, radius, o.border, o.mapBlur);
    if (!mapUrl) {
      applyFrostedFallback();
      return;
    }
    parts.feImage.setAttribute("href", mapUrl);
    parts.feImage.setAttribute("width", String(w));
    parts.feImage.setAttribute("height", String(h));
    setBackdrop(`url(#${id}) blur(${o.blur}px) saturate(${o.saturate})`);
  };

  refresh();

  let timer: ReturnType<typeof setTimeout> | null = null;
  const ro = new ResizeObserver(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(refresh, 120);
  });
  ro.observe(el);

  return {
    supported: true,
    refresh,
    destroy: () => {
      delete el.dataset.lgAttached;
      ro.disconnect();
      if (timer) clearTimeout(timer);
      parts.filter.remove();
      setBackdrop("");
    },
  };
}

/**
 * Physics-accurate Apple iOS 26/27 Liquid Glass Capsule Lens:
 * - Snell's Law SDF displacement map (symmetric 360° bezel, 0% interior ghosting)
 * - 3-channel RGB prismatic dispersion at the curved rim
 * - 2x supersampled directional dual-angle specular rim overlay (works on all browsers)
 * - Live `setStrength(multiplier)` for smooth optical boost while dragging/sliding
 */
export function attachLiquidCapsuleLens(
  el: HTMLElement,
  opts?: LiquidCapsuleLensOptions
): LiquidCapsuleLensHandle {
  if (el.dataset.lgAttached === "1") {
    return { supported: true, refresh: () => {}, setStrength: () => {}, destroy: () => {} };
  }
  el.dataset.lgAttached = "1";

  const o = {
    strength: 24,
    chromaRatio: 0.16,
    bezelRatio: 0.34,
    ior: 1.52,
    blur: 0.6,
    saturate: 1.65,
    brightness: 1.08,
    specularOpacity: 0.92,
    fallbackBlur: 14,
    ...opts,
  };

  const setBackdrop = (value: string) => {
    el.style.backdropFilter = value;
    (el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      value;
  };

  // Directional specular rim overlay element (sharp on Chrome, Edge, Safari, Firefox)
  const specularEl = document.createElement("img");
  specularEl.alt = "";
  specularEl.setAttribute("aria-hidden", "true");
  specularEl.style.position = "absolute";
  specularEl.style.inset = "0";
  specularEl.style.width = "100%";
  specularEl.style.height = "100%";
  specularEl.style.pointerEvents = "none";
  specularEl.style.borderRadius = "inherit";
  specularEl.style.userSelect = "none";
  el.appendChild(specularEl);

  let lastW = 0;
  let lastH = 0;
  let currentMultiplier = 1;

  const updateSpecular = (w: number, h: number) => {
    const specUrl = makeCapsuleSpecularMap(w, h, o.specularOpacity);
    if (specUrl) specularEl.src = specUrl;
  };

  const applyFrostedFallback = () => {
    setBackdrop(`blur(${o.fallbackBlur}px) saturate(${o.saturate}) brightness(${o.brightness})`);
  };

  if (!isRefractionSupported()) {
    applyFrostedFallback();
    const refreshFallback = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (!w || !h || (Math.abs(w - lastW) <= 1 && Math.abs(h - lastH) <= 1)) return;
      lastW = w;
      lastH = h;
      updateSpecular(w, h);
    };
    refreshFallback();
    const ro = new ResizeObserver(refreshFallback);
    ro.observe(el);
    return {
      supported: false,
      refresh: refreshFallback,
      setStrength: () => {},
      destroy: () => {
        delete el.dataset.lgAttached;
        ro.disconnect();
        specularEl.remove();
        setBackdrop("");
      },
    };
  }

  const id = `lg-capsule-${++uid}`;
  const computeScales = (mult: number) => {
    const s = o.strength * mult;
    return [s * (1 + o.chromaRatio), s, s * (1 - o.chromaRatio)];
  };
  const parts = buildFilter(id, computeScales(1), "G");

  const setStrength = (multiplier: number) => {
    if (Math.abs(multiplier - currentMultiplier) < 0.02) return;
    currentMultiplier = multiplier;
    const scales = computeScales(multiplier);
    for (let i = 0; i < 3; i++) {
      parts.disps[i].setAttribute("scale", scales[i].toFixed(2));
    }
  };

  const refresh = () => {
    const w = Math.round(el.offsetWidth);
    const h = Math.round(el.offsetHeight);
    if (!w || !h || w > 840 || h > 840) {
      applyFrostedFallback();
      return;
    }
    if (Math.abs(w - lastW) <= 1 && Math.abs(h - lastH) <= 1) return;
    lastW = w;
    lastH = h;

    const mapUrl = makeSnellCapsuleMap(w, h, o.bezelRatio, o.ior);
    updateSpecular(w, h);

    if (!mapUrl) {
      applyFrostedFallback();
      return;
    }
    parts.feImage.setAttribute("href", mapUrl);
    parts.feImage.setAttribute("width", String(w));
    parts.feImage.setAttribute("height", String(h));
    setBackdrop(
      `url(#${id}) blur(${o.blur}px) saturate(${o.saturate}) brightness(${o.brightness})`
    );
  };

  refresh();

  let timer: ReturnType<typeof setTimeout> | null = null;
  const ro = new ResizeObserver(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(refresh, 90);
  });
  ro.observe(el);

  return {
    supported: true,
    refresh,
    setStrength,
    destroy: () => {
      delete el.dataset.lgAttached;
      ro.disconnect();
      if (timer) clearTimeout(timer);
      parts.filter.remove();
      specularEl.remove();
      setBackdrop("");
    },
  };
}

/**
 * Borderless frosted Liquid Glass track for capsule bars:
 * Gives the capsule bar body visible frosted volume + subtle Snell edge refraction at rounded ends,
 * with zero hard border lines.
 */
export function attachFrostedCapsuleTrack(
  el: HTMLElement,
  opts?: { scale?: number; bezelRatio?: number; ior?: number; blur?: number }
) {
  if (el.dataset.lgAttached === "1") {
    return { supported: true, refresh: () => {}, destroy: () => {} };
  }
  el.dataset.lgAttached = "1";

  const scale = opts?.scale ?? 20;
  const bezelRatio = opts?.bezelRatio ?? 0.28;
  const ior = opts?.ior ?? 1.5;
  const blur = opts?.blur ?? 24;

  const setBackdrop = (value: string) => {
    el.style.backdropFilter = value;
    (el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      value;
  };

  const applyFallback = () => {
    setBackdrop(`blur(${blur}px) saturate(1.95) brightness(1.16)`);
  };

  if (!isRefractionSupported()) {
    applyFallback();
    return {
      supported: false,
      refresh: () => {},
      destroy: () => {
        delete el.dataset.lgAttached;
        setBackdrop("");
      },
    };
  }

  const id = `lg-track-${++uid}`;
  const filter = document.createElementNS(SVG_NS, "filter");
  filter.setAttribute("id", id);
  filter.setAttribute("x", "0");
  filter.setAttribute("y", "0");
  filter.setAttribute("width", "100%");
  filter.setAttribute("height", "100%");
  filter.setAttribute("color-interpolation-filters", "sRGB");

  const feImage = document.createElementNS(SVG_NS, "feImage");
  feImage.setAttribute("x", "0");
  feImage.setAttribute("y", "0");
  feImage.setAttribute("result", "map");
  feImage.setAttribute("preserveAspectRatio", "none");
  filter.appendChild(feImage);

  const disp = document.createElementNS(SVG_NS, "feDisplacementMap");
  disp.setAttribute("in", "SourceGraphic");
  disp.setAttribute("in2", "map");
  disp.setAttribute("scale", String(scale));
  disp.setAttribute("xChannelSelector", "R");
  disp.setAttribute("yChannelSelector", "G");
  filter.appendChild(disp);

  ensureDefs().appendChild(filter);

  let lastW = 0;
  let lastH = 0;

  const refresh = () => {
    const w = Math.round(el.offsetWidth);
    const h = Math.round(el.offsetHeight);
    if (!w || !h || w > 840 || h > 840) {
      applyFallback();
      return;
    }
    if (Math.abs(w - lastW) <= 1 && Math.abs(h - lastH) <= 1) return;
    lastW = w;
    lastH = h;
    const mapUrl = makeSnellCapsuleMap(w, h, bezelRatio, ior);
    if (!mapUrl) {
      applyFallback();
      return;
    }
    feImage.setAttribute("href", mapUrl);
    feImage.setAttribute("width", String(w));
    feImage.setAttribute("height", String(h));
    setBackdrop(`url(#${id}) blur(${blur}px) saturate(1.95) brightness(1.16)`);
  };

  refresh();

  let timer: ReturnType<typeof setTimeout> | null = null;
  const ro = new ResizeObserver(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(refresh, 90);
  });
  ro.observe(el);

  return {
    supported: true,
    refresh,
    destroy: () => {
      delete el.dataset.lgAttached;
      ro.disconnect();
      if (timer) clearTimeout(timer);
      filter.remove();
      setBackdrop("");
    },
  };
}

/**
 * High-punch single-pass convex magnifying Liquid Glass bubble for iOS 26/27 capsule tabs:
 * - Zero hard border lines, zero specular PNG outlines
 * - Gentle 3D liquid gel refraction at rest (restScale = 14)
 * - Ramps smoothly to strong optical droplet magnification (maxScale = 46) while gliding/dragging
 */
export function attachMagnifyingGlassBubble(
  el: HTMLElement,
  opts?: { restScale?: number; maxScale?: number; bezelRatio?: number; ior?: number }
): MagnifyingBubbleHandle {
  if (el.dataset.lgAttached === "1") {
    return { supported: true, refresh: () => {}, setFluid: () => {}, destroy: () => {} };
  }
  el.dataset.lgAttached = "1";

  const restScale = opts?.restScale ?? 14;
  const maxScale = opts?.maxScale ?? 46;
  const bezelRatio = opts?.bezelRatio ?? 0.46;
  const ior = opts?.ior ?? 1.56;

  const setBackdrop = (value: string) => {
    el.style.backdropFilter = value;
    (el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      value;
  };

  if (!isRefractionSupported()) {
    setBackdrop("blur(8px) saturate(1.75) brightness(1.1)");
    return {
      supported: false,
      refresh: () => {},
      setFluid: (fluid: number) => {
        if (fluid > 0.04) {
          setBackdrop("blur(4px) saturate(1.9) brightness(1.15)");
        } else {
          setBackdrop("blur(8px) saturate(1.75) brightness(1.1)");
        }
      },
      destroy: () => {
        delete el.dataset.lgAttached;
        setBackdrop("");
      },
    };
  }

  const id = `lg-bubble-${++uid}`;
  const filter = document.createElementNS(SVG_NS, "filter");
  filter.setAttribute("id", id);
  filter.setAttribute("x", "0");
  filter.setAttribute("y", "0");
  filter.setAttribute("width", "100%");
  filter.setAttribute("height", "100%");
  filter.setAttribute("color-interpolation-filters", "sRGB");

  const feImage = document.createElementNS(SVG_NS, "feImage");
  feImage.setAttribute("x", "0");
  feImage.setAttribute("y", "0");
  feImage.setAttribute("result", "map");
  feImage.setAttribute("preserveAspectRatio", "none");
  filter.appendChild(feImage);

  const disp = document.createElementNS(SVG_NS, "feDisplacementMap");
  disp.setAttribute("in", "SourceGraphic");
  disp.setAttribute("in2", "map");
  disp.setAttribute("scale", String(restScale));
  disp.setAttribute("xChannelSelector", "R");
  disp.setAttribute("yChannelSelector", "G");
  filter.appendChild(disp);

  ensureDefs().appendChild(filter);

  let lastW = 0;
  let lastH = 0;
  let lastScale = -1;
  let lastFluidBucket = -1;

  const applyFluidBackdrop = (clamped: number) => {
    const t = Math.min(1, clamped);
    const nextScale = Math.round((restScale + (maxScale - restScale) * t) * 10) / 10;
    if (Math.abs(nextScale - lastScale) >= 0.4) {
      lastScale = nextScale;
      disp.setAttribute("scale", String(nextScale));
    }
    const bucket = Math.round(t * 10);
    if (bucket !== lastFluidBucket) {
      lastFluidBucket = bucket;
      const blurPx = (2.6 - 2.25 * t).toFixed(2);
      const sat = (1.82 + 0.18 * t).toFixed(2);
      const bright = (1.1 + 0.08 * t).toFixed(2);
      setBackdrop(`url(#${id}) blur(${blurPx}px) saturate(${sat}) brightness(${bright})`);
    }
  };

  const refresh = () => {
    const w = Math.round(el.offsetWidth);
    const h = Math.round(el.offsetHeight);
    if (!w || !h || w > 840 || h > 840) return;
    if (Math.abs(w - lastW) <= 1 && Math.abs(h - lastH) <= 1) return;
    lastW = w;
    lastH = h;
    const mapUrl = makeSnellCapsuleMap(w, h, bezelRatio, ior);
    if (!mapUrl) return;
    feImage.setAttribute("href", mapUrl);
    feImage.setAttribute("width", String(w));
    feImage.setAttribute("height", String(h));
    lastFluidBucket = -1;
    applyFluidBackdrop(0);
  };

  refresh();

  const setFluid = (fluid: number) => {
    const clamped = Math.max(0, Math.min(1.2, fluid));
    applyFluidBackdrop(clamped);
  };

  let timer: ReturnType<typeof setTimeout> | null = null;
  const ro = new ResizeObserver(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(refresh, 90);
  });
  ro.observe(el);

  return {
    supported: true,
    refresh,
    setFluid,
    destroy: () => {
      delete el.dataset.lgAttached;
      ro.disconnect();
      if (timer) clearTimeout(timer);
      filter.remove();
      setBackdrop("");
    },
  };
}

/**
 * Ultra-Lightweight Cross-Browser (Firefox + Safari + Chrome) Optical Liquid Glass Lens Filter:
 * - Single-pass `<feDisplacementMap>` (zero RGB color fringing/red artifacts, 4x faster GPU pass)
 * - Pre-baked once at mount (zero canvas/PNG regeneration or texture uploads during drag/glide!)
 * - Uses `filterUnits="objectBoundingBox"` + `preserveAspectRatio="none"` so the single cached
 *   Snell SDF map scales seamlessly with the capsule without touching SVG attributes per frame.
 */
export function createCrossBrowserOpticalLens(opts?: {
  maxScale?: number;
  bezelRatio?: number;
  ior?: number;
}): CrossBrowserOpticalLensHandle {
  const maxScale = opts?.maxScale ?? 22;
  const bezelRatio = opts?.bezelRatio ?? 0.42;
  const ior = opts?.ior ?? 1.52;

  const id = `lg-optical-${++uid}`;
  const filter = document.createElementNS(SVG_NS, "filter");
  filter.setAttribute("id", id);
  filter.setAttribute("filterUnits", "objectBoundingBox");
  filter.setAttribute("x", "0");
  filter.setAttribute("y", "0");
  filter.setAttribute("width", "1");
  filter.setAttribute("height", "1");
  filter.setAttribute("color-interpolation-filters", "sRGB");

  const feImage = document.createElementNS(SVG_NS, "feImage");
  feImage.setAttribute("x", "0%");
  feImage.setAttribute("y", "0%");
  feImage.setAttribute("width", "100%");
  feImage.setAttribute("height", "100%");
  feImage.setAttribute("result", "map");
  feImage.setAttribute("preserveAspectRatio", "none");

  // Generate the Snell capsule displacement map ONCE at mount (never during animation!)
  const mapUrl = makeSnellCapsuleMap(144, 56, bezelRatio, ior);
  if (mapUrl) {
    feImage.setAttribute("href", mapUrl);
    feImage.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", mapUrl);
  }
  filter.appendChild(feImage);

  // Single clean colorless displacement pass (zero red/green/blue rainbow artifacts)
  const disp = document.createElementNS(SVG_NS, "feDisplacementMap");
  disp.setAttribute("in", "SourceGraphic");
  disp.setAttribute("in2", "map");
  disp.setAttribute("scale", "0");
  disp.setAttribute("xChannelSelector", "R");
  disp.setAttribute("yChannelSelector", "G");
  filter.appendChild(disp);

  ensureDefs().appendChild(filter);

  let lastScale = 0;

  const setFluid = (fluid: number) => {
    const clamped = Math.max(0, Math.min(1.1, fluid));
    const s = Math.round(maxScale * clamped * 2) / 2;
    if (Math.abs(s - lastScale) < 0.5) return;
    lastScale = s;
    disp.setAttribute("scale", s.toFixed(1));
  };

  return {
    filterId: id,
    updateGeometry: () => {
      // No-op: objectBoundingBox + cached map requires zero per-frame SVG geometry mutations
    },
    setFluid,
    destroy: () => {
      filter.remove();
    },
  };
}

export function useLiquidGlass<T extends HTMLElement>(
  opts?: LiquidGlassOptions,
  enabled = true
) {
  const ref = useRef<T>(null);
  const scale = opts?.scale;
  const chroma = opts?.chroma;
  const border = opts?.border;
  const mapBlur = opts?.mapBlur;
  const blur = opts?.blur;
  const saturate = opts?.saturate;
  const radius = opts?.radius;
  const fallbackBlur = opts?.fallbackBlur;

  useEffect(() => {
    if (!enabled || !ref.current) return;
    const handle = attachLiquidGlass(ref.current, {
      scale,
      chroma,
      border,
      mapBlur,
      blur,
      saturate,
      radius,
      fallbackBlur,
    });
    return () => handle.destroy();
  }, [enabled, scale, chroma, border, mapBlur, blur, saturate, radius, fallbackBlur]);

  return ref;
}
