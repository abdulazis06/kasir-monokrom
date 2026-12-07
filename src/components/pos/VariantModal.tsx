"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { GlassDialog } from "@/components/ui/GlassDialog";
import { MenuItemDTO } from "@/types/pos";
import { formatRupiah } from "@/lib/format";
import {
  getQuickNoteChips,
  hasNoteChip,
  toggleNoteChip,
} from "@/lib/menuNotes";

interface VariantModalProps {
  open: boolean;
  onClose: () => void;
  item: MenuItemDTO | null;
  categoryType: "BEVERAGE" | "FOOD";
  onConfirm: (payload: {
    menuItemId: number;
    name: string;
    description?: string | null;
    categoryType: "BEVERAGE" | "FOOD";
    unitPrice: number;
    quantity: number;
    selectedVariants: Record<string, string>;
    notes: string;
  }) => void;
}

export function VariantModal({
  open,
  onClose,
  item,
  categoryType,
  onConfirm,
}: VariantModalProps) {
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [multiFlavors, setMultiFlavors] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");

  const latchedItemRef = useRef<MenuItemDTO | null>(item);
  const latchedCategoryTypeRef = useRef<"BEVERAGE" | "FOOD">(categoryType);
  if (item) {
    latchedItemRef.current = item;
    latchedCategoryTypeRef.current = categoryType;
  }
  const activeItem = item ?? latchedItemRef.current;
  const activeCategoryType = item ? categoryType : latchedCategoryTypeRef.current;

  const groupedVariants = useMemo(() => {
    if (!activeItem) return [] as [string, MenuItemDTO["variants"]][];
    const map = new Map<string, MenuItemDTO["variants"]>();
    for (const v of activeItem.variants) {
      const arr = map.get(v.groupName) ?? [];
      arr.push(v);
      map.set(v.groupName, arr);
    }
    return Array.from(map.entries());
  }, [activeItem]);

  useEffect(() => {
    if (!item || !open) return;
    const defaults: Record<string, string> = {};
    for (const [group, opts] of groupedVariants) {
      if (group === "Add-on" || group === "Rasa") continue;
      if (opts.length > 0) {
        defaults[group] = opts[0].optionName;
      }
    }
    setSelected(defaults);
    const flavorOpts = groupedVariants.find(([g]) => g === "Rasa")?.[1];
    setMultiFlavors(
      flavorOpts && flavorOpts.length > 0 ? [flavorOpts[0].optionName] : []
    );
    setQuantity(1);
    setNotes("");
  }, [item, open, groupedVariants]);

  const computedUnitPrice = useMemo(() => {
    if (!activeItem) return 0;
    let price = activeItem.basePrice;
    for (const [group, option] of Object.entries(selected)) {
      const matched = activeItem.variants.find(
        (v) => v.groupName === group && v.optionName === option
      );
      if (matched?.isPriceOverride) {
        price = matched.priceDelta;
      }
    }
    for (const [group, option] of Object.entries(selected)) {
      const matched = activeItem.variants.find(
        (v) => v.groupName === group && v.optionName === option
      );
      if (matched && !matched.isPriceOverride) {
        price += matched.priceDelta;
      }
    }
    return price;
  }, [activeItem, selected]);

  const maxFlavors = useMemo(() => {
    const paket = selected["Paket"];
    if (!paket) return null;
    const match = paket.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : null;
  }, [selected]);

  const hasRasaGroup = useMemo(
    () => groupedVariants.some(([g]) => g === "Rasa"),
    [groupedVariants]
  );
  const isAddDisabled = hasRasaGroup && multiFlavors.length === 0;

  const quickNoteChips = useMemo(() => {
    if (!activeItem) return [];
    return getQuickNoteChips(activeItem.name, activeCategoryType, activeItem.description);
  }, [activeItem, activeCategoryType]);

  if (!activeItem) return null;

  function toggleFlavor(flavor: string) {
    setMultiFlavors((prev) => {
      if (prev.includes(flavor)) {
        return prev.filter((f) => f !== flavor);
      }
      if (maxFlavors !== null && prev.length >= maxFlavors) {
        return prev;
      }
      return [...prev, flavor];
    });
  }

  function handleAdd() {
    if (!activeItem || isAddDisabled) return;
    const finalVariants = { ...selected };
    let displayName = activeItem.name;

    if (activeItem.name.toLowerCase() === "kue balok" && finalVariants["Paket"]) {
      const pcs = finalVariants["Paket"].replace(/\D/g, "");
      if (pcs) displayName = `kue balok isi ${pcs}`;
    }

    const noteParts: string[] = [];
    if (multiFlavors.length > 0) {
      noteParts.push(multiFlavors.join(", "));
    }
    if (notes.trim()) {
      noteParts.push(notes.trim());
    }

    onConfirm({
      menuItemId: activeItem.id,
      name: displayName,
      description: activeItem.description ?? null,
      categoryType: activeCategoryType,
      unitPrice: computedUnitPrice,
      quantity,
      selectedVariants: finalVariants,
      notes: noteParts.join(" · "),
    });
    onClose();
  }

  return (
    <GlassDialog
      open={open}
      onClose={onClose}
      title={activeItem.name}
      subtitle={
        activeItem.description ||
        (groupedVariants.length > 0 ? "Pilih varian dan catatan" : "Tambah keterangan atau catatan pesanan")
      }
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {groupedVariants.map(([group, opts]) => {
          const isAddon = group === "Add-on";
          const isMultiRasa = group === "Rasa";

          return (
            <div key={group}>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-white/80">{group}</span>
                <span className="text-[11px] text-white/60">
                  {isMultiRasa
                    ? maxFlavors !== null
                      ? `Maksimal ${maxFlavors} rasa (${multiFlavors.length}/${maxFlavors})`
                      : "Bisa lebih dari 1"
                    : isAddon
                    ? "Opsional"
                    : "Pilih 1"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {opts.map((opt) => {
                  const isActive = isMultiRasa
                    ? multiFlavors.includes(opt.optionName)
                    : selected[group] === opt.optionName;
                  const isFlavorLimitReached =
                    isMultiRasa &&
                    !isActive &&
                    maxFlavors !== null &&
                    multiFlavors.length >= maxFlavors;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isFlavorLimitReached}
                      onClick={() => {
                        if (isMultiRasa) {
                          toggleFlavor(opt.optionName);
                        } else if (isAddon) {
                          setSelected((prev) => {
                            const next = { ...prev };
                            if (next[group] === opt.optionName) {
                              delete next[group];
                            } else {
                              next[group] = opt.optionName;
                            }
                            return next;
                          });
                        } else {
                          setSelected((prev) => ({
                            ...prev,
                            [group]: opt.optionName,
                          }));
                          if (group === "Paket") {
                            const m = opt.optionName.match(/(\d+)/);
                            const nextMax = m ? parseInt(m[1], 10) : null;
                            if (nextMax !== null) {
                              setMultiFlavors((prev) => prev.slice(0, nextMax));
                            }
                          }
                        }
                      }}
                      className={`h-9 rounded-full border px-3.5 text-xs font-medium transition-colors active:scale-[0.98] ${
                        isActive
                          ? "border-white bg-white text-[#0e1017]"
                          : isFlavorLimitReached
                          ? "cursor-not-allowed border-white/[0.08] bg-white/[0.04] text-white/35"
                          : "border-white/[0.14] bg-white/[0.09] text-white/90 hover:bg-white/[0.16]"
                      }`}
                    >
                      <span>{opt.optionName}</span>
                      {opt.isPriceOverride && (
                        <span
                          className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                            isActive ? "text-[#0e1017]/70" : "text-white/55"
                          }`}
                        >
                          {formatRupiah(opt.priceDelta)}
                        </span>
                      )}
                      {!opt.isPriceOverride && opt.priceDelta > 0 && (
                        <span
                          className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                            isActive ? "text-amber-700" : "text-amber-300"
                          }`}
                        >
                          +{formatRupiah(opt.priceDelta)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div>
          <label
            htmlFor="variant-notes"
            className="mb-1.5 block text-xs font-medium text-white/80"
          >
            Keterangan / catatan pesanan
          </label>
          {quickNoteChips.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {quickNoteChips.map((chip) => {
                const isSelected = hasNoteChip(notes, chip.label);
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() =>
                      setNotes((prev) => toggleNoteChip(prev, chip, quickNoteChips))
                    }
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors active:scale-[0.97] ${
                      isSelected
                        ? "border-amber-400 bg-amber-400/20 text-amber-200"
                        : "border-white/[0.14] bg-white/[0.09] text-white/80 hover:bg-white/[0.16] hover:text-white"
                    }`}
                  >
                    {isSelected ? "✓ " : "+ "}
                    {chip.label}
                  </button>
                );
              })}
            </div>
          )}
          <input
            id="variant-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              activeCategoryType === "BEVERAGE"
                ? "Misal: less sugar, es pisah..."
                : "Misal: sambal pisah, tanpa kerupuk, nasi setengah..."
            }
            className="h-10 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] px-3.5 text-sm text-white placeholder-white/45 outline-none focus:border-amber-500 focus:bg-white/[0.14]"
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/[0.14] pt-4">
          <div className="flex items-center gap-1 rounded-full border border-white/[0.14] bg-white/[0.09] p-1">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/[0.10] active:scale-[0.95]"
            >
              <Minus className="h-4 w-4" strokeWidth={1.6} />
            </button>
            <span className="w-7 text-center font-mono text-sm font-semibold tabular-nums text-white">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/[0.10] active:scale-[0.95]"
            >
              <Plus className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>

          <button
            type="button"
            disabled={isAddDisabled}
            onClick={handleAdd}
            className="ethereal-hero-mint flex h-10 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-transform duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            <span className="font-mono tabular-nums">
              Tambah · {formatRupiah(computedUnitPrice * quantity)}
            </span>
          </button>
        </div>
      </div>
    </GlassDialog>
  );
}
