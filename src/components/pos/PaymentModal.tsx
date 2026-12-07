"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, Banknote, CheckCircle2, QrCode, Wallet } from "lucide-react";
import { GlassDialog } from "@/components/ui/GlassDialog";
import { formatRupiah } from "@/lib/format";

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  standNumber: string;
  orderType: "DINE_IN" | "TAKEAWAY";
  grandTotal: number;
  submitting: boolean;
  onConfirmPayment: (payload: {
    paymentMethod: "CASH" | "QRIS";
    cashReceived: number;
  }) => void;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

const CASH_PRESETS = [
  { label: "10k", amount: 10000 },
  { label: "20k", amount: 20000 },
  { label: "50k", amount: 50000 },
  { label: "100k", amount: 100000 },
  { label: "150k", amount: 150000 },
];

const QR_SIZE = 25;

/**
 * Generates a deterministic 25x25 QR-style matrix with standard finder,
 * alignment, and timing patterns seeded by the merchant NMID + order data.
 */
function buildDeterministicQrMatrix(seedText: string): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: QR_SIZE }, () =>
    Array<boolean>(QR_SIZE).fill(false)
  );
  const reserved: boolean[][] = Array.from({ length: QR_SIZE }, () =>
    Array<boolean>(QR_SIZE).fill(false)
  );

  const setModule = (r: number, c: number, val: boolean) => {
    if (r < 0 || r >= QR_SIZE || c < 0 || c >= QR_SIZE) return;
    matrix[r][c] = val;
    reserved[r][c] = true;
  };

  const placeFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= QR_SIZE || c < 0 || c >= QR_SIZE) continue;
        if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
          setModule(r, c, false);
        } else {
          const onOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const onInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setModule(r, c, onOuter || onInner);
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, QR_SIZE - 7);
  placeFinder(QR_SIZE - 7, 0);

  // 5x5 alignment pattern at (16, 16) for Version 2 (25x25)
  for (let dr = 0; dr < 5; dr++) {
    for (let dc = 0; dc < 5; dc++) {
      const onEdge = dr === 0 || dr === 4 || dc === 0 || dc === 4;
      const isCenter = dr === 2 && dc === 2;
      setModule(16 + dr, 16 + dc, onEdge || isCenter);
    }
  }

  // Timing patterns
  for (let i = 8; i < QR_SIZE - 8; i++) {
    const dark = i % 2 === 0;
    setModule(6, i, dark);
    setModule(i, 6, dark);
  }

  // Dark module
  setModule(QR_SIZE - 8, 8, true);

  // Deterministic FNV-1a + xorshift32 fill for data modules
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0 || 0x9e3779b9;
  const nextBit = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) % 2 === 0;
  };

  for (let r = 0; r < QR_SIZE; r++) {
    for (let c = 0; c < QR_SIZE; c++) {
      if (!reserved[r][c]) {
        matrix[r][c] = nextBit();
      }
    }
  }

  return matrix;
}

export function PaymentModal({
  open,
  onClose,
  standNumber,
  orderType,
  grandTotal,
  submitting,
  onConfirmPayment,
}: PaymentModalProps) {
  const [method, setMethod] = useState<"CASH" | "QRIS">("CASH");
  const [cashInput, setCashInput] = useState<string>("");

  useEffect(() => {
    if (open) {
      setMethod("CASH");
      setCashInput(String(grandTotal));
    }
  }, [open, grandTotal]);

  const cashNumeric = Math.max(0, Number(cashInput.replace(/\D/g, "")) || 0);
  const changeAmount = cashNumeric - grandTotal;
  const isCashSufficient = method === "QRIS" || cashNumeric >= grandTotal;
  const qrMatrix = useMemo(
    () =>
      buildDeterministicQrMatrix(
        `MONOKROM-COFFEE-SPACE|ID1020345678901|${standNumber}|${grandTotal}`
      ),
    [standNumber, grandTotal]
  );

  return (
    <GlassDialog
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={`Pembayaran Stand #${standNumber}`}
      subtitle={orderType === "DINE_IN" ? "Dine In" : "Takeaway"}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1 rounded-full bg-white/[0.08] p-1">
          {(["CASH", "QRIS"] as const).map((m) => {
            const active = method === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`relative flex h-9 items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors ${
                  active ? "text-[#0e1017]" : "text-white/80 hover:text-white"
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="paymentMethodPill"
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="absolute inset-0 rounded-full bg-white shadow-sm"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  {m === "CASH" ? (
                    <Banknote className="h-4 w-4" strokeWidth={1.5} />
                  ) : (
                    <QrCode className="h-4 w-4" strokeWidth={1.5} />
                  )}
                  {m === "CASH" ? "Cash" : "QRIS"}
                </span>
              </button>
            );
          })}
        </div>

        <div className="ethereal-card-soft flex items-center justify-between rounded-2xl px-4 py-3.5">
          <span className="text-xs font-medium text-white/65">Total tagihan</span>
          <span className="font-mono text-2xl font-semibold tabular-nums text-white">
            {formatRupiah(grandTotal)}
          </span>
        </div>

        <AnimatePresence mode="wait">
          {method === "CASH" ? (
            <motion.div
              key="cash-view"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="cash-received"
                  className="mb-1.5 block text-xs font-medium text-white/65"
                >
                  Uang diterima dari customer
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-sm font-medium text-white/55">
                    Rp
                  </span>
                  <input
                    id="cash-received"
                    type="text"
                    inputMode="numeric"
                    value={cashNumeric ? cashNumeric.toLocaleString("id-ID") : ""}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "");
                      setCashInput(digits);
                    }}
                    placeholder="Nominal diterima"
                    className="h-12 w-full rounded-xl border border-white/[0.16] bg-white/[0.10] pl-11 pr-4 font-mono text-xl font-semibold tabular-nums text-white outline-none transition-colors focus:border-amber-500 focus:bg-white/[0.14]"
                  />
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs text-white/65">
                  Nominal cepat
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setCashInput(String(grandTotal))}
                    className={`h-10 rounded-full border px-3 text-xs font-medium transition-colors active:scale-[0.98] ${
                      cashNumeric === grandTotal
                        ? "border-zinc-900 bg-white text-[#0e1017]"
                        : "border-white/[0.14] bg-white/[0.09] text-white/90 hover:bg-white/[0.16]"
                    }`}
                  >
                    Uang pas
                  </button>
                  {CASH_PRESETS.map((preset) => {
                    const isSelected = cashNumeric === preset.amount;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setCashInput(String(preset.amount))}
                        className={`h-10 rounded-full border px-3 font-mono text-xs font-medium tabular-nums transition-colors active:scale-[0.98] ${
                          isSelected
                            ? "border-zinc-900 bg-white text-[#0e1017]"
                            : "border-white/[0.14] bg-white/[0.09] text-white/90 hover:bg-white/[0.16]"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 transition-colors ${
                  isCashSufficient
                    ? "border-amber-500/35 bg-amber-500/12 text-amber-200"
                    : "border-red-500/30 bg-red-500/10 text-red-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  {isCashSufficient ? (
                    <CheckCircle2 className="h-4 w-4 text-amber-300" strokeWidth={1.6} />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-red-300" strokeWidth={1.6} />
                  )}
                  <span className="text-xs font-medium">
                    {isCashSufficient ? "Kembalian" : "Uang kurang"}
                  </span>
                </div>
                <span className="font-mono text-2xl font-semibold tabular-nums">
                  {formatRupiah(Math.abs(changeAmount))}
                </span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="qris-view"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              className="ethereal-card-soft flex flex-col items-center rounded-2xl p-5 text-center"
            >
              <div className="mb-2 text-xs font-medium text-white/80">
                QRIS Monokrom Coffee Space
              </div>
              <div className="my-2 flex h-44 w-44 items-center justify-center rounded-2xl bg-white p-3 shadow-sm">
                <svg
                  viewBox={`0 0 ${QR_SIZE + 2} ${QR_SIZE + 2}`}
                  shapeRendering="crispEdges"
                  role="img"
                  aria-label={`QRIS Monokrom Coffee Space Stand ${standNumber} sebesar ${formatRupiah(grandTotal)}`}
                  className="h-full w-full text-neutral-950"
                >
                  <rect x="0" y="0" width={QR_SIZE + 2} height={QR_SIZE + 2} fill="#ffffff" />
                  {qrMatrix.map((row, r) =>
                    row.map((dark, c) =>
                      dark ? (
                        <rect
                          key={`${r}-${c}`}
                          x={c + 1}
                          y={r + 1}
                          width="1"
                          height="1"
                          fill="currentColor"
                        />
                      ) : null
                    )
                  )}
                </svg>
              </div>
              <div className="font-mono text-[11px] font-medium text-white/55 tabular-nums">
                NMID: ID1020345678901 · Stand #{standNumber || "-"}
              </div>
              <p className="mt-1 text-xs text-white/65">
                Pastikan pembayaran QRIS{" "}
                <strong className="font-mono font-semibold text-white">
                  {formatRupiah(grandTotal)}
                </strong>{" "}
                sudah masuk sebelum konfirmasi
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          disabled={!isCashSufficient || submitting}
          onClick={() =>
            onConfirmPayment({
              paymentMethod: method,
              cashReceived: method === "CASH" ? cashNumeric : grandTotal,
            })
          }
          className="ethereal-hero-mint flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold transition-transform duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0b0d14] border-t-transparent" />
          ) : (
            <>
              <Wallet className="h-4 w-4" strokeWidth={1.5} />
              <span>
                {method === "CASH"
                  ? "Konfirmasi cash & cetak struk"
                  : "Konfirmasi QRIS & cetak struk"}
              </span>
            </>
          )}
        </button>
      </div>
    </GlassDialog>
  );
}
