"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Lock } from "lucide-react";
import { GlassDialog } from "@/components/ui/GlassDialog";
import { ActiveShiftDTO } from "@/types/pos";
import { formatRupiah } from "@/lib/format";

interface ShiftModalProps {
  open: boolean;
  mode: "open" | "close";
  userRole?: "OWNER" | "CASHIER";
  activeShift: ActiveShiftDTO | null;
  cashierName: string;
  onClose: () => void;
  onSubmitOpen: (openingCash: number) => Promise<void>;
  onSubmitClose: (closingCash: number) => Promise<void>;
}

const OPENING_PRESETS = [200000, 300000, 500000];

export function ShiftModal({
  open,
  mode,
  userRole = "CASHIER",
  activeShift,
  cashierName,
  onClose,
  onSubmitOpen,
  onSubmitClose,
}: ShiftModalProps) {
  const [cashVal, setCashVal] = useState("300000");
  const [loading, setLoading] = useState(false);
  const latchedModeRef = useRef<"open" | "close">(mode);
  if (open) {
    latchedModeRef.current = mode;
  }
  const effectiveMode = open ? mode : latchedModeRef.current;
  const isLockedOpen = effectiveMode === "open" && userRole === "CASHIER";

  useEffect(() => {
    if (open) {
      if (effectiveMode === "open") {
        setCashVal("300000");
      } else if (activeShift) {
        setCashVal(String(activeShift.expectedCash));
      }
    }
  }, [open, effectiveMode, activeShift]);

  const numericVal = Math.max(0, Number(cashVal.replace(/\D/g, "")) || 0);
  const variance = activeShift ? numericVal - activeShift.expectedCash : 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (effectiveMode === "open") {
        await onSubmitOpen(numericVal);
        onClose();
      } else {
        await onSubmitClose(numericVal);
        if (userRole === "OWNER") {
          onClose();
        }
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <GlassDialog
      open={open}
      onClose={onClose}
      lightDismiss={!isLockedOpen}
      hideCloseButton={isLockedOpen}
      maxWidthClass="max-w-md"
      title={effectiveMode === "open" ? "Buka shift kasir" : "Tutup shift & rekap kas"}
      subtitle={
        effectiveMode === "open"
          ? `Kasir ${cashierName} · masukkan modal awal laci`
          : `Rekap akhir shift kasir ${cashierName}`
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {effectiveMode === "close" && activeShift && (
          <div className="ethereal-card-soft space-y-2 rounded-2xl p-4 text-xs">
            <div className="flex justify-between text-white/65">
              <span>Modal awal laci</span>
              <span className="font-mono font-medium tabular-nums text-white">
                {formatRupiah(activeShift.openingCash)}
              </span>
            </div>
            <div className="flex justify-between text-white/65">
              <span>Penjualan cash ({activeShift.orderCount} order)</span>
              <span className="font-mono font-semibold tabular-nums text-amber-300">
                +{formatRupiah(activeShift.cashSales)}
              </span>
            </div>
            <div className="flex justify-between text-white/65">
              <span>Penjualan QRIS</span>
              <span className="font-mono font-semibold tabular-nums text-sky-300">
                {formatRupiah(activeShift.qrisSales)}
              </span>
            </div>
            <div className="flex justify-between border-t border-white/[0.14] pt-2 text-sm font-semibold text-white">
              <span>Ekspektasi kas di laci</span>
              <span className="font-mono tabular-nums">
                {formatRupiah(activeShift.expectedCash)}
              </span>
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="shift-cash-input"
            className="mb-1.5 block text-xs font-medium text-white/65"
          >
            {effectiveMode === "open" ? "Modal awal laci (cash)" : "Total uang fisik di laci"}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-sm font-medium text-white/55">
              Rp
            </span>
            <input
              id="shift-cash-input"
              type="text"
              inputMode="numeric"
              value={numericVal ? numericVal.toLocaleString("id-ID") : ""}
              onChange={(e) => setCashVal(e.target.value.replace(/\D/g, ""))}
              className="h-11 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] pl-11 pr-4 font-mono text-lg font-semibold tabular-nums text-white outline-none focus:border-amber-500 focus:bg-white/[0.14]"
            />
          </div>

          {effectiveMode === "open" && (
            <div className="mt-2 flex gap-2">
              {OPENING_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setCashVal(String(amt))}
                  className={`h-9 flex-1 rounded-full border font-mono text-xs font-medium tabular-nums transition-colors ${
                    numericVal === amt
                      ? "border-zinc-900 bg-white text-[#0e1017]"
                      : "border-white/[0.14] bg-white/[0.09] text-white/90 hover:bg-white/[0.16]"
                  }`}
                >
                  {amt / 1000}k
                </button>
              ))}
            </div>
          )}
        </div>

        {effectiveMode === "close" && activeShift && (
          <div
            className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-medium ${
              variance === 0
                ? "border-amber-500/35 bg-amber-500/12 text-amber-200"
                : variance > 0
                ? "border-sky-500/35 bg-sky-500/12 text-sky-200"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            <span className="flex items-center gap-1.5">
              {variance < 0 ? (
                <AlertTriangle className="h-4 w-4 text-amber-300" strokeWidth={1.5} />
              ) : (
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
              )}
              Selisih kas
            </span>
            <span className="font-mono text-sm font-semibold tabular-nums">
              {variance === 0
                ? "Pas (Rp0)"
                : `${variance > 0 ? "+" : ""}${formatRupiah(variance)}`}
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="ethereal-hero-mint flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold transition-transform duration-150 active:scale-[0.98] disabled:opacity-50"
        >
          {effectiveMode === "open" ? (
            <>
              <Clock className="h-4 w-4" strokeWidth={1.5} />
              Mulai shift kasir
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </>
          ) : (
            <>
              <Lock className="h-4 w-4" strokeWidth={1.5} />
              Konfirmasi tutup shift
            </>
          )}
        </button>
      </form>
    </GlassDialog>
  );
}
