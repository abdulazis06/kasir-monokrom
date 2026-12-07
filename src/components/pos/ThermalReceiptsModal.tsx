"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { CheckCircle2, Copy, Printer, Receipt, UtensilsCrossed } from "lucide-react";
import { GlassDialog } from "@/components/ui/GlassDialog";
import { OrderDTO } from "@/types/pos";
import { formatReceiptDateTime, formatRupiah } from "@/lib/format";

interface ThermalReceiptsModalProps {
  open: boolean;
  onClose: () => void;
  order: OrderDTO | null;
  isReprint?: boolean;
}

type PrintTarget = "customer" | "kitchen1" | "kitchen2" | "all";
const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

function CustomerReceiptPaper({
  order,
  showReprintLabel,
}: {
  order: OrderDTO;
  showReprintLabel: boolean;
}) {
  return (
    <div className="mx-auto w-[290px] bg-white px-4 py-5 font-mono text-[12px] leading-snug text-neutral-950">
      <div className="mb-2 flex flex-col items-center text-center">
        <div className="mb-1 flex h-8 w-8 items-center justify-center rounded-md border-2 border-neutral-950 font-display text-base font-semibold">
          M
        </div>
        <div className="text-[10px] font-medium uppercase tracking-widest">Monokrom</div>
        <div className="mt-1 font-display text-[15px] font-semibold tracking-tight">
          Monokrom Coffee Space
        </div>
        <div className="mt-0.5 text-[10px] leading-tight text-neutral-700">
          Jl. Perwira No.7 Kecamatan Cilacap Tengah Kab. Cilacap Jawa Tengah 53223
        </div>
        <div className="mt-1.5 text-[12px] font-semibold tabular-nums">{order.receiptCode}</div>
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="space-y-0.5 text-[11px]">
        <div className="flex justify-between">
          <span>Pelanggan</span>
          <span className="font-semibold">: {order.standNumber}</span>
        </div>
        <div className="flex justify-between">
          <span>Transaksi</span>
          <span>: {formatReceiptDateTime(order.createdAt)}</span>
        </div>
        <div className="flex justify-between">
          <span>Karyawan</span>
          <span>: {order.user.name}</span>
        </div>
      </div>

      {showReprintLabel && (
        <>
          <div className="my-2 border-t border-dashed border-neutral-500" />
          <div className="text-center text-[11px] font-semibold uppercase tracking-wider">
            Cetak Ulang
          </div>
        </>
      )}

      <div className="my-2 border-t border-dashed border-neutral-500" />
      <div className="text-center text-[12px] font-semibold">
        {order.orderType === "DINE_IN" ? "Dine In" : "Takeaway"}
      </div>
      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="space-y-2">
        {order.items.map((item) => (
          <div key={item.id}>
            <div className="font-semibold">{item.itemNameSnapshot}</div>
            {item.notes && (
              <div className="text-[10px] text-neutral-600">{item.notes}</div>
            )}
            <div className="flex justify-between text-[11px] tabular-nums">
              <span>
                {item.quantity} x {formatRupiah(item.unitPrice)}
              </span>
              <span className="font-semibold">{formatRupiah(item.lineTotal)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="space-y-0.5 text-[11px] tabular-nums">
        <div className="flex justify-between">
          <span>Jumlah Item :</span>
          <span>{order.totalItems}</span>
        </div>
        <div className="flex justify-between">
          <span>Jumlah Kuantitas :</span>
          <span>{order.totalQty}</span>
        </div>
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="space-y-1 text-[11px] tabular-nums">
        <div className="flex justify-between">
          <span>Subtotal :</span>
          <span>{formatRupiah(order.subtotal)}</span>
        </div>
        {order.discountAmount > 0 && (
          <div className="flex justify-between">
            <span>Diskon :</span>
            <span>-{formatRupiah(order.discountAmount)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Total :</span>
          <span>{formatRupiah(order.grandTotal)}</span>
        </div>
        <div className="flex justify-between pt-1 text-[15px] font-semibold">
          <span>Grand Total :</span>
          <span>{formatRupiah(order.grandTotal)}</span>
        </div>
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="space-y-0.5 text-[11px] tabular-nums">
        <div className="flex justify-between">
          <span>{order.paymentMethod === "CASH" ? "Tunai" : "QRIS"} :</span>
          <span className="font-semibold">{formatRupiah(order.cashReceived)}</span>
        </div>
        {order.paymentMethod === "CASH" && (
          <div className="flex justify-between">
            <span>Kembali :</span>
            <span className="font-semibold">{formatRupiah(order.changeAmount)}</span>
          </div>
        )}
      </div>

      <div className="my-2.5 border-t border-dashed border-neutral-500" />

      <div className="text-center text-[11px]">
        <div className="font-semibold">Terima Kasih</div>
        <div className="mt-0.5 text-[10px] text-neutral-700">
          Instagram : @monokrom.coffeespace
        </div>
      </div>
    </div>
  );
}

function KitchenBaristaTicketPaper({
  order,
  copyTag,
}: {
  order: OrderDTO;
  copyTag?: string;
}) {
  return (
    <div className="mx-auto w-[290px] bg-white px-4 py-5 font-mono text-[12px] leading-snug text-neutral-950">
      <div className="text-center">
        <div className="font-display text-[17px] font-semibold tracking-tight">
          Dapur &amp; Barista
        </div>
        {copyTag && (
          <div className="text-[10px] font-medium text-neutral-600">{copyTag}</div>
        )}
        <div className="mt-0.5 text-[12px] font-semibold tabular-nums">{order.receiptCode}</div>
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="py-1 text-center font-display text-4xl font-semibold tracking-tight tabular-nums">
        {order.standNumber}
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="flex justify-between text-[11px]">
        <span className="font-semibold">{order.user.name}</span>
        <span>{formatReceiptDateTime(order.createdAt)}</span>
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="text-center text-[12px] font-semibold">
        {order.orderType === "DINE_IN" ? "Dine In" : "Takeaway"}
      </div>

      <div className="my-2 border-t border-dashed border-neutral-500" />

      <div className="space-y-2 text-[13px]">
        {order.items.map((item) => (
          <div key={item.id}>
            <div className="font-semibold leading-tight">
              {item.quantity} PCS x {item.itemNameSnapshot.toLowerCase()}
            </div>
            {item.notes && (
              <div className="pl-2 text-[11px] font-medium text-neutral-700">
                {item.notes.toLowerCase()}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ThermalReceiptsModal({
  open,
  onClose,
  order,
  isReprint = false,
}: ThermalReceiptsModalProps) {
  const [activeTab, setActiveTab] = useState<"customer" | "kitchen">("customer");
  const [printTarget, setPrintTarget] = useState<PrintTarget>("all");
  const [mounted, setMounted] = useState(false);

  const latchedOrderRef = useRef<OrderDTO | null>(order);
  if (order) {
    latchedOrderRef.current = order;
  }
  const activeOrder = order ?? latchedOrderRef.current;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (order?.id) {
      setActiveTab("customer");
    }
  }, [order?.id]);

  if (!activeOrder) return null;

  const showReprintBanner = isReprint || activeOrder.reprintCount > 0;

  function triggerPrint(target: PrintTarget) {
    setPrintTarget(target);
    setTimeout(() => {
      window.print();
    }, 80);
  }

  const printPortal = (
    <div id="thermal-print-area" className="hidden print:block">
      {(printTarget === "customer" || printTarget === "all") && (
        <div className={printTarget === "all" ? "thermal-page-break" : ""}>
          <CustomerReceiptPaper
            order={activeOrder}
            showReprintLabel={showReprintBanner}
          />
        </div>
      )}
      {printTarget === "kitchen1" && (
        <div>
          <KitchenBaristaTicketPaper order={activeOrder} copyTag="Dapur & Barista" />
        </div>
      )}
      {(printTarget === "kitchen2" || printTarget === "all") && (
        <div className="thermal-page-break">
          <KitchenBaristaTicketPaper order={activeOrder} copyTag="Copy 1 — Dapur" />
        </div>
      )}
      {(printTarget === "kitchen2" || printTarget === "all") && (
        <div>
          <KitchenBaristaTicketPaper order={activeOrder} copyTag="Copy 2 — Barista" />
        </div>
      )}
    </div>
  );

  return (
    <>
      <GlassDialog
        open={open}
        onClose={onClose}
        maxWidthClass="max-w-xl"
        title={isReprint ? "Cetak ulang struk & tiket" : "Pembayaran berhasil"}
        subtitle={`Stand #${activeOrder.standNumber} · ${activeOrder.receiptCode} · ${activeOrder.paymentMethod}`}
      >
        {!isReprint && (
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-amber-400/40 bg-amber-400/15 px-4 py-3 text-amber-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-amber-300" strokeWidth={1.6} />
              <div className="text-sm font-semibold tabular-nums text-amber-100">
                Lunas · {formatRupiah(activeOrder.grandTotal)}
              </div>
            </div>
            {activeOrder.paymentMethod === "CASH" && (
              <div className="font-mono text-sm font-semibold tabular-nums text-amber-300">
                Kembali {formatRupiah(activeOrder.changeAmount)}
              </div>
            )}
          </div>
        )}

        <div className="mb-4 flex gap-1 rounded-full bg-white/[0.08] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("customer")}
            className={`flex h-9 flex-1 items-center justify-center gap-2 rounded-full text-xs font-medium transition-colors ${
              activeTab === "customer"
                ? "bg-white text-[#0e1017] shadow-sm"
                : "text-white/75 hover:text-white"
            }`}
          >
            <Receipt className="h-4 w-4" strokeWidth={1.5} />
            Struk customer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("kitchen")}
            className={`flex h-9 flex-1 items-center justify-center gap-2 rounded-full text-xs font-medium transition-colors ${
              activeTab === "kitchen"
                ? "bg-white text-[#0e1017] shadow-sm"
                : "text-white/75 hover:text-white"
            }`}
          >
            <UtensilsCrossed className="h-4 w-4" strokeWidth={1.5} />
            Tiket dapur &amp; barista
          </button>
        </div>

        <div className="scrollbar-thin mb-5 flex max-h-[44vh] justify-center overflow-y-auto rounded-2xl border border-white/[0.14] bg-black/30 py-4">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="h-fit overflow-hidden rounded-lg shadow-xl"
          >
            {activeTab === "customer" ? (
              <CustomerReceiptPaper
                order={activeOrder}
                showReprintLabel={showReprintBanner}
              />
            ) : (
              <KitchenBaristaTicketPaper order={activeOrder} />
            )}
          </motion.div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => triggerPrint("customer")}
            className="flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.16] bg-white/[0.09] px-3 text-xs font-medium text-white/90 transition-colors hover:bg-white/[0.16] active:scale-[0.98]"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>Struk</span>
          </button>
          <button
            type="button"
            onClick={() => triggerPrint("kitchen1")}
            className="flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.16] bg-white/[0.09] px-3 text-xs font-medium text-white/90 transition-colors hover:bg-white/[0.16] active:scale-[0.98]"
          >
            <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>Tiket (1x)</span>
          </button>
          <button
            type="button"
            onClick={() => triggerPrint("kitchen2")}
            className="flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.16] bg-white/[0.09] px-3 text-xs font-medium text-white/90 transition-colors hover:bg-white/[0.16] active:scale-[0.98]"
          >
            <Copy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>Tiket (2x)</span>
          </button>
          <button
            type="button"
            onClick={() => triggerPrint("all")}
            className="ethereal-hero-mint flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-transform active:scale-[0.98]"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>Cetak semua</span>
          </button>
        </div>
      </GlassDialog>
      {mounted ? createPortal(printPortal, document.body) : null}
    </>
  );
}
