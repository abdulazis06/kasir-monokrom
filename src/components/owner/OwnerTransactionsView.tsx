"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Ban, Printer, Search } from "lucide-react";
import { OrderDTO } from "@/types/pos";
import { formatReceiptDateTime, formatRupiah } from "@/lib/format";
import { GlassDialog } from "@/components/ui/GlassDialog";

interface OwnerTransactionsViewProps {
  onInspectOrder: (order: OrderDTO) => void;
  onDataMutated: () => void;
}

export function OwnerTransactionsView({
  onInspectOrder,
  onDataMutated,
}: OwnerTransactionsViewProps) {
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [voidTarget, setVoidTarget] = useState<OrderDTO | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadOrders = useCallback(
    async (overrideSearch?: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams();
        if (paymentFilter !== "ALL") params.set("paymentMethod", paymentFilter);
        if (statusFilter !== "ALL") params.set("status", statusFilter);
        const query = (overrideSearch !== undefined ? overrideSearch : debouncedSearch).trim();
        if (query) params.set("search", query);

        const res = await fetch(`/api/orders?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          setLoadError(data.error || "Gagal memuat daftar transaksi.");
          return;
        }
        setOrders(data.orders || []);
      } catch {
        setLoadError("Gagal terhubung ke server saat memuat transaksi.");
      } finally {
        setLoading(false);
      }
    },
    [paymentFilter, statusFilter, debouncedSearch]
  );

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function handleConfirmVoid(e: React.FormEvent) {
    e.preventDefault();
    if (!voidTarget || !voidReason.trim() || voiding) return;
    setVoiding(true);
    setVoidError(null);
    try {
      const res = await fetch(`/api/orders/${voidTarget.id}/void`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voidReason: voidReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVoidError(data.error || "Gagal membatalkan transaksi.");
        return;
      }
      setVoidTarget(null);
      setVoidReason("");
      await loadOrders();
      onDataMutated();
    } catch {
      setVoidError("Gagal terhubung ke server saat memproses void.");
    } finally {
      setVoiding(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">
            Audit transaksi &amp; void
          </h1>
          <p className="text-xs text-white/65">
            Pantau seluruh struk, cetak ulang, atau batalkan transaksi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-white/55"
              strokeWidth={1.6}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setDebouncedSearch(search);
                  loadOrders(search);
                }
              }}
              placeholder="Cari struk atau stand"
              className="floating-glass h-9 rounded-full pl-9 pr-4 text-xs font-medium text-white placeholder-white/45 outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="floating-glass h-9 rounded-full px-3.5 text-xs font-medium leading-[34px] text-white/90 outline-none focus:ring-2 focus:ring-amber-500/40"
          >
            <option value="ALL" className="bg-[#161922] text-white">
              Semua metode
            </option>
            <option value="CASH" className="bg-[#161922] text-white">
              Cash
            </option>
            <option value="QRIS" className="bg-[#161922] text-white">
              QRIS
            </option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="floating-glass h-9 rounded-full px-3.5 text-xs font-medium leading-[34px] text-white/90 outline-none focus:ring-2 focus:ring-amber-500/40"
          >
            <option value="ALL" className="bg-[#161922] text-white">
              Semua status
            </option>
            <option value="PAID" className="bg-[#161922] text-white">
              Paid
            </option>
            <option value="VOID" className="bg-[#161922] text-white">
              Void
            </option>
          </select>
        </div>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-red-500/25 bg-red-500/12 px-4 py-2.5 text-xs font-medium text-red-200">
          {loadError}
        </div>
      )}

      <div className="ethereal-card rounded-[24px]">
        <div className="scrollbar-thin overflow-x-auto overflow-y-hidden rounded-[24px]">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-white/[0.12] bg-white/[0.07] text-xs font-semibold text-white/65">
              <tr>
                <th className="px-5 py-3.5">Struk &amp; waktu</th>
                <th className="px-4 py-3.5">Stand</th>
                <th className="px-4 py-3.5">Kasir</th>
                <th className="px-4 py-3.5">Tipe</th>
                <th className="px-4 py-3.5">Item</th>
                <th className="px-4 py-3.5">Metode</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.08]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-white/55">
                    Memuat transaksi
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-white/55">
                    Tidak ada transaksi ditemukan
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="transition-colors hover:bg-white/[0.07]">
                    <td className="px-5 py-3">
                      <div className="font-mono font-semibold tabular-nums text-white">
                        {o.receiptCode}
                      </div>
                      <div className="text-[11px] text-white/55">
                        {formatReceiptDateTime(o.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="stand-tag h-6 min-w-6 px-1.5 text-[11px]">
                        #{o.standNumber}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-white/90">{o.user.name}</td>
                    <td className="px-4 py-3 text-white/65">
                      {o.orderType === "DINE_IN" ? "Dine In" : "Takeaway"}
                    </td>
                    <td className="max-w-[220px] truncate px-4 py-3 text-white/65">
                      {o.items
                        .map((i) => `${i.quantity}x ${i.itemNameSnapshot}`)
                        .join(", ")}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                          o.paymentMethod === "QRIS"
                            ? "bg-sky-500/15 text-sky-200"
                            : "bg-amber-500/20 text-amber-200"
                        }`}
                      >
                        {o.paymentMethod}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-white">
                      {formatRupiah(o.grandTotal)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          o.status === "PAID"
                            ? "bg-emerald-500/15 text-emerald-200"
                            : "bg-red-500/15 text-red-300"
                        }`}
                      >
                        {o.status === "PAID" ? "Paid" : "Void"}
                      </span>
                      {o.voidReason && (
                        <div className="mt-0.5 text-[10px] text-red-300">
                          {o.voidReason}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onInspectOrder(o)}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-white/[0.16] bg-white/[0.10] px-3 text-[11px] font-medium text-white/90 transition-colors hover:bg-white/[0.16]"
                        >
                          <Printer className="h-3.5 w-3.5" strokeWidth={1.6} />
                          Struk
                        </button>
                        {o.status === "PAID" && (
                          <button
                            type="button"
                            onClick={() => {
                              setVoidTarget(o);
                              setVoidReason("");
                              setVoidError(null);
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-red-500/12 px-3 text-[11px] font-medium text-red-300 transition-colors hover:bg-red-500/20"
                          >
                            <Ban className="h-3.5 w-3.5" strokeWidth={1.6} />
                            Void
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <GlassDialog
        open={Boolean(voidTarget)}
        onClose={() => !voiding && setVoidTarget(null)}
        maxWidthClass="max-w-md"
        title="Batalkan transaksi (void)"
        subtitle={
          voidTarget
            ? `Struk ${voidTarget.receiptCode} · Stand #${voidTarget.standNumber} · ${formatRupiah(voidTarget.grandTotal)}`
            : ""
        }
      >
        <form onSubmit={handleConfirmVoid} className="space-y-4">
          <div>
            <label
              htmlFor="void-reason"
              className="mb-1.5 block text-xs font-medium text-white/80"
            >
              Alasan pembatalan
            </label>
            <textarea
              id="void-reason"
              required
              rows={3}
              value={voidReason}
              onChange={(e) => {
                setVoidReason(e.target.value);
                if (voidError) setVoidError(null);
              }}
              placeholder="Salah input menu atau pelanggan batal"
              className="w-full rounded-xl border border-white/[0.16] bg-white/[0.10] p-3 text-sm text-white placeholder-white/45 outline-none focus:border-amber-500 focus:bg-white/[0.14]"
            />
          </div>

          {voidError && (
            <div className="rounded-xl bg-red-500/12 px-3 py-2 text-xs font-medium text-red-300">
              {voidError}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={voiding}
              onClick={() => setVoidTarget(null)}
              className="h-9 rounded-full border border-white/[0.16] bg-white/[0.09] px-4 text-xs font-medium text-white/90 hover:bg-white/[0.16] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={voiding || !voidReason.trim()}
              className="h-9 rounded-full bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 active:scale-[0.98] disabled:opacity-50"
            >
              {voiding ? "Memproses..." : "Konfirmasi void"}
            </button>
          </div>
        </form>
      </GlassDialog>
    </div>
  );
}
