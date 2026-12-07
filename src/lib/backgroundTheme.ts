export type BackgroundPresetId = "sunlit" | "clean-cafe" | "fluted" | "twilight";

export interface BackgroundPresetOption {
  id: BackgroundPresetId;
  label: string;
  description: string;
  imageSrc: string;
  isBright: boolean;
  swatchStyle: string;
}

export const DEFAULT_BG_PRESET: BackgroundPresetId = "sunlit";
export const BG_PRESET_STORAGE_KEY = "monokrom_bg_preset_v2";
export const BG_PRESET_EVENT = "monokrom-bg-preset-change";

export const BACKGROUND_PRESETS: BackgroundPresetOption[] = [
  {
    id: "sunlit",
    label: "Sunlit Travertine",
    description: "Beton & batu travertine terang + sorot cahaya tajam",
    imageSrc: "/monokrom-sunlit.webp",
    isBright: true,
    swatchStyle:
      "linear-gradient(135deg, #f3ebe0 0%, #cfc6b8 42%, #8e877c 70%, #5c5750 100%)",
  },
  {
    id: "clean-cafe",
    label: "Minimalist Bar",
    description: "Sudut bar kopi terang, bersih & lapang",
    imageSrc: "/monokrom-clean-cafe.webp",
    isBright: true,
    swatchStyle:
      "linear-gradient(135deg, #f0eae0 0%, #d8cfc1 52%, #b28858 84%, #6f6a66 100%)",
  },
  {
    id: "fluted",
    label: "Fluted Glass",
    description: "Garis kaca fluted tajam + cahaya amber & slate",
    imageSrc: "/monokrom-fluted.webp",
    isBright: false,
    swatchStyle:
      "repeating-linear-gradient(90deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.02) 4px, transparent 5px), linear-gradient(135deg, #4b556b 0%, #d49d56 58%, #3c4252 100%)",
  },
  {
    id: "twilight",
    label: "Monokrom Space",
    description: "Foto arsitektur asli Monokrom Coffee Space",
    imageSrc: "/monokrom-bg.jpg",
    isBright: false,
    swatchStyle:
      "radial-gradient(circle at 60% 35%, #b8732a 0%, #2b272d 58%, #10131c 100%)",
  },
];

export function isValidBgPreset(value: string | null): value is BackgroundPresetId {
  return (
    value === "sunlit" ||
    value === "clean-cafe" ||
    value === "fluted" ||
    value === "twilight"
  );
}

export function getStoredBgPreset(): BackgroundPresetId {
  if (typeof window === "undefined") return DEFAULT_BG_PRESET;
  try {
    const raw = localStorage.getItem(BG_PRESET_STORAGE_KEY);
    if (isValidBgPreset(raw)) return raw;
  } catch {
    // ignore restricted storage
  }
  return DEFAULT_BG_PRESET;
}

export function setStoredBgPreset(preset: BackgroundPresetId) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(BG_PRESET_STORAGE_KEY, preset);
  } catch {
    // ignore restricted storage
  }
  window.dispatchEvent(new CustomEvent(BG_PRESET_EVENT, { detail: preset }));
}
