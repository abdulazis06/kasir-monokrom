"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Banknote,
  Check,
  ChevronUp,
  Clock,
  Coffee,
  Cookie,
  CupSoda,
  Flame,
  Hash,
  History,
  LayoutDashboard,
  LayoutGrid,
  Leaf,
  Minus,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Soup,
  Store,
  Trash2,
  Utensils,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useCartStore } from "@/store/cartStore";
import {
  getQuickNoteChips,
  hasNoteChip,
  toggleNoteChip,
} from "@/lib/menuNotes";
import {
  ActiveShiftDTO,
  CategoryDTO,
  MenuItemDTO,
  OrderDTO,
  SessionUser,
} from "@/types/pos";
import { formatReceiptDateTime, formatRupiah } from "@/lib/format";
import { EtherealTopNav, TopNavItem } from "@/components/layout/EtherealTopNav";
import { LiquidGlassCapsule } from "@/components/ui/LiquidGlassCapsule";
import { GlassCategoryStrip } from "@/components/ui/GlassCategoryStrip";
import { VariantModal } from "./VariantModal";
import { PaymentModal } from "./PaymentModal";
import { ThermalReceiptsModal } from "./ThermalReceiptsModal";
import { ShiftModal } from "./ShiftModal";

interface PosWorkspaceProps {
  initialUser: SessionUser;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
let lastCartUserId: number | null = null;

const POS_NAV_ITEMS: TopNavItem[] = [
  { id: "POS", label: "Kasir", icon: Store },
  { id: "HISTORY", label: "Riwayat", icon: History },
  { id: "SHIFT", label: "Shift", icon: Clock },
];

function getCategoryIcon(slug: string, type: string) {
  if (slug.includes("matcha")) return Leaf;
  if (
    slug.includes("choco") ||
    slug.includes("kopsu") ||
    slug.includes("americano") ||
    slug.includes("manual")
  )
    return Coffee;
  if (
    slug.includes("tea") ||
    slug.includes("mocktail") ||
    slug.includes("susu") ||
    slug.includes("milk")
  )
    return CupSoda;
  if (slug.includes("indomie") || slug.includes("dimsum")) return Soup;
  if (
    slug.includes("kue") ||
    slug.includes("pancong") ||
    slug.includes("snack") ||
    slug.includes("tangsu")
  )
    return Cookie;
  if (slug.includes("rice")) return Utensils;
  return type === "BEVERAGE" ? Coffee : UtensilsCrossed;
}

interface PosMenuCardProps {
  item: MenuItemDTO;
  catName: string;
  catType: "BEVERAGE" | "FOOD";
  inCartQty: number;
  onCardClick: (item: MenuItemDTO, catType: "BEVERAGE" | "FOOD") => void;
  onQuickAdd: (e: React.MouseEvent, item: MenuItemDTO, catType: "BEVERAGE" | "FOOD") => void;
}

const PosMenuCard = memo(function PosMenuCard({
  item,
  catName,
  catType,
  inCartQty,
  onCardClick,
  onQuickAdd,
}: PosMenuCardProps) {
  const hasPriceOverride = item.variants.some((v) => v.isPriceOverride);

  return (
    <div
      onClick={() => onCardClick(item, catType)}
      className={`flex flex-col justify-between rounded-[22px] p-4 transition-[border-color,background-color,transform,box-shadow] duration-150 ${
        item.isAvailable
          ? "ethereal-card cursor-pointer hover:border-white hover:bg-white/[0.10] hover:shadow-md active:scale-[0.98]"
          : "cursor-not-allowed border border-white/[0.10] bg-black/45 opacity-60"
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <span className="truncate text-[11px] font-medium text-white/65">
          {catName}
        </span>

        {inCartQty > 0 ? (
          <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 px-1.5 font-mono text-[11px] font-semibold text-[#1c1306] shadow-sm">
            {inCartQty}
          </span>
        ) : !item.isAvailable ? (
          <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-300">
            Habis
          </span>
        ) : item.hasVariants ? (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-white/80">
            <SlidersHorizontal className="h-2.5 w-2.5" strokeWidth={1.6} />
            Opsi
          </span>
        ) : null}
      </div>

      <div className="mb-3">
        <h3 className="font-display text-[15px] font-semibold leading-snug text-white">
          {item.name}
        </h3>
        {item.description && (
          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-white/65">
            {item.description}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between pt-1">
        <span className="font-mono text-sm font-semibold tabular-nums text-amber-300">
          {hasPriceOverride
            ? `${formatRupiah(item.basePrice)}+`
            : formatRupiah(item.basePrice)}
        </span>

        {item.isAvailable && (
          <button
            type="button"
            onClick={(e) => onQuickAdd(e, item, catType)}
            aria-label={`Tambah cepat ${item.name}`}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#0e1017] shadow-sm transition-all duration-150 hover:bg-amber-500 hover:text-[#1c1306] active:scale-[0.94]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.8} />
          </button>
        )}
      </div>
    </div>
  );
});

export function PosWorkspace({ initialUser }: PosWorkspaceProps) {
  const router = useRouter();
  const {
    items: cartItems,
    standNumber,
    orderType,
    discountAmount,
    addItem,
    updateQty,
    updateNotes,
    removeItem,
    setStandNumber,
    setOrderType,
    clearCart,
  } = useCartStore();

  const [activeNav, setActiveNav] = useState<"POS" | "HISTORY" | "SHIFT">("POS");
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [selectedType, setSelectedType] = useState<"ALL" | "BEVERAGE" | "FOOD">("ALL");
  const [selectedCatSlug, setSelectedCatSlug] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingMenu, setLoadingMenu] = useState(true);

  const [activeShift, setActiveShift] = useState<ActiveShiftDTO | null>(null);
  const [shiftModalMode, setShiftModalMode] = useState<"open" | "close" | null>(null);
  const [shiftOrders, setShiftOrders] = useState<OrderDTO[]>([]);
  const [historySearch, setHistorySearch] = useState("");

  const [variantTarget, setVariantTarget] = useState<{
    item: MenuItemDTO;
    categoryType: "BEVERAGE" | "FOOD";
  } | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [receiptModalOrder, setReceiptModalOrder] = useState<OrderDTO | null>(null);
  const [receiptIsReprint, setReceiptIsReprint] = useState(false);

  const [standErrorShake, setStandErrorShake] = useState(0);
  const [standShaking, setStandShaking] = useState(false);
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [reprintingId, setReprintingId] = useState<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (lastCartUserId !== null && lastCartUserId !== initialUser.userId) {
      useCartStore.getState().clearCart();
    }
    lastCartUserId = initialUser.userId;
  }, [initialUser.userId]);

  useEffect(() => {
    if (initialUser.role === "OWNER") {
      router.prefetch("/owner/dashboard");
    }
  }, [initialUser.role, router]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      if (activeNav !== "POS") {
        setActiveNav("POS");
        requestAnimationFrame(() => searchInputRef.current?.focus());
      } else {
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeNav]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchShift = useCallback(async () => {
    const res = await fetch("/api/shifts/current");
    if (res.ok) {
      const data = await res.json();
      setActiveShift(data.shift);
      if (!data.shift && initialUser.role === "CASHIER") {
        setShiftModalMode("open");
      }
    }
  }, [initialUser.role]);

  const fetchMenu = useCallback(async () => {
    setLoadingMenu(true);
    try {
      const res = await fetch("/api/menu");
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories || []);
      }
    } finally {
      setLoadingMenu(false);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    const res = await fetch("/api/orders?scope=shift");
    if (res.ok) {
      const data = await res.json();
      setShiftOrders(data.orders || []);
    }
  }, []);

  useEffect(() => {
    fetchMenu();
    fetchShift();
    fetchHistory();
  }, [fetchMenu, fetchShift, fetchHistory]);

  const visibleCategories = useMemo(() => {
    if (selectedType === "ALL") return categories;
    return categories.filter((c) => c.type === selectedType);
  }, [categories, selectedType]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: { item: MenuItemDTO; catName: string; catType: "BEVERAGE" | "FOOD" }[] = [];
    for (const cat of visibleCategories) {
      if (selectedCatSlug !== "all" && cat.slug !== selectedCatSlug) continue;
      for (const item of cat.items) {
        if (
          q &&
          !item.name.toLowerCase().includes(q) &&
          !(item.description ?? "").toLowerCase().includes(q) &&
          !cat.name.toLowerCase().includes(q)
        ) {
          continue;
        }
        list.push({ item, catName: cat.name, catType: cat.type });
      }
    }
    return list;
  }, [visibleCategories, selectedCatSlug, searchQuery]);

  const subtotal = useMemo(
    () => cartItems.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0),
    [cartItems]
  );
  const totalQty = useMemo(
    () => cartItems.reduce((acc, i) => acc + i.quantity, 0),
    [cartItems]
  );
  const grandTotal = Math.max(0, subtotal - discountAmount);

  const cartQtyByMenuId = useMemo(() => {
    const map = new Map<number, number>();
    for (const ci of cartItems) {
      map.set(ci.menuItemId, (map.get(ci.menuItemId) ?? 0) + ci.quantity);
    }
    return map;
  }, [cartItems]);

  const handleMenuCardClick = useCallback(
    (item: MenuItemDTO, catType: "BEVERAGE" | "FOOD") => {
      if (!item.isAvailable) return;
      setVariantTarget({ item, categoryType: catType });
    },
    []
  );

  const handleQuickAdd = useCallback(
    (e: React.MouseEvent, item: MenuItemDTO, catType: "BEVERAGE" | "FOOD") => {
      e.stopPropagation();
      if (!item.isAvailable) return;
      const needsVariantModal =
        item.hasVariants &&
        item.variants.some(
          (v) =>
            v.groupName !== "Suhu" || v.isPriceOverride || v.priceDelta !== 0
        );
      if (needsVariantModal) {
        setVariantTarget({ item, categoryType: catType });
        return;
      }
      const defaultIce = item.variants.find(
        (v) => v.groupName === "Suhu" && v.optionName === "Ice"
      );
      addItem({
        menuItemId: item.id,
        name: item.name,
        description: item.description ?? null,
        categoryType: catType,
        unitPrice: item.basePrice,
        quantity: 1,
        selectedVariants: defaultIce ? { Suhu: "Ice" } : {},
        notes: "",
      });
      showToast(`+1 ${item.name}${defaultIce ? " (Ice)" : ""}`);
    },
    [addItem, showToast]
  );

  function handleProceedPayment() {
    if (cartItems.length === 0) return;
    if (!standNumber.trim()) {
      setStandErrorShake((k) => k + 1);
      setStandShaking(true);
      setTimeout(() => setStandShaking(false), 300);
      showToast("Isi nomor stand pesanan terlebih dahulu");
      return;
    }
    setMobileCartOpen(false);
    setPaymentOpen(true);
  }

  async function handleConfirmPayment(payload: {
    paymentMethod: "CASH" | "QRIS";
    cashReceived: number;
  }) {
    setSubmittingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          standNumber: standNumber.trim(),
          orderType,
          paymentMethod: payload.paymentMethod,
          cashReceived: payload.cashReceived,
          discountAmount,
          items: cartItems.map((c) => ({
            menuItemId: c.menuItemId,
            name: c.name,
            quantity: c.quantity,
            selectedVariants: c.selectedVariants,
            notes: c.notes,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menyimpan transaksi");
        return;
      }

      setPaymentOpen(false);
      clearCart();
      setReceiptIsReprint(false);
      setReceiptModalOrder(data.order);
      fetchShift();
      fetchHistory();
    } finally {
      setSubmittingOrder(false);
    }
  }

  async function handleReprintOrder(orderId: number) {
    if (reprintingId !== null) return;
    setReprintingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/reprint`, {
        method: "PATCH",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.order) {
        showToast(data?.error || "Gagal mencetak ulang struk");
        return;
      }
      setReceiptIsReprint(true);
      setReceiptModalOrder(data.order);
      fetchHistory();
    } catch {
      showToast("Koneksi terputus saat mencetak ulang");
    } finally {
      setReprintingId(null);
    }
  }

  async function handleOpenShift(openingCash: number) {
    const res = await fetch("/api/shifts/open", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ openingCash }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = data?.error || "Gagal membuka shift kasir";
      showToast(msg);
      throw new Error(msg);
    }
    await fetchShift();
    showToast("Shift kasir dibuka");
  }

  async function handleCloseShift(closingCash: number) {
    const res = await fetch("/api/shifts/close", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ closingCash }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = data?.error || "Gagal menutup shift kasir";
      showToast(msg);
      throw new Error(msg);
    }
    await fetchShift();
    showToast("Shift kasir ditutup");
  }

  async function handleLogout() {
    clearCart();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return shiftOrders;
    return shiftOrders.filter(
      (o) =>
        o.receiptCode.toLowerCase().includes(q) ||
        o.standNumber.toLowerCase().includes(q)
    );
  }, [shiftOrders, historySearch]);

  const renderBillsPanel = (isMobileDrawer = false) => (
    <>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-baseline gap-2">
          <h2 className="font-display text-base font-semibold text-white">
            Bills
          </h2>
          <span className="font-mono text-xs font-medium text-white/65 tabular-nums">
            {totalQty} qty
          </span>
        </div>
        <div className="flex items-center gap-2">
          {cartItems.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-medium text-white/65 transition-colors hover:text-red-300"
            >
              Kosongkan
            </button>
          )}
          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              aria-label="Tutup panel Bills"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.1] text-white/80 transition-colors hover:bg-white/[0.18] hover:text-white"
            >
              <X className="h-4 w-4" strokeWidth={1.7} />
            </button>
          )}
        </div>
      </div>

      {/* Stand Number + Dine In / Takeaway */}
      <div className="ethereal-card-soft mb-3 space-y-2.5 rounded-2xl p-3">
        <motion.div
          animate={
            standShaking
              ? { x: [0, -6, 6, -4, 4, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.26, ease: EASE_OUT }}
          className="flex items-center justify-between gap-3"
        >
          <label
            htmlFor={isMobileDrawer ? "stand-input-mobile" : "stand-input"}
            className="flex items-center gap-1.5 text-xs font-medium text-white/80"
          >
            <Hash className="h-4 w-4 text-white/55" strokeWidth={1.6} />
            Nomor stand
          </label>
          <input
            id={isMobileDrawer ? "stand-input-mobile" : "stand-input"}
            type="text"
            inputMode="numeric"
            value={standNumber}
            onChange={(e) => setStandNumber(e.target.value)}
            placeholder="23"
            className={`h-10 w-32 rounded-xl border px-3 text-right font-mono text-base font-semibold tabular-nums text-white outline-none transition-colors ${
              standErrorShake > 0 && !standNumber.trim()
                ? "border-red-500 bg-red-500/10"
                : "border-white/[0.16] bg-white/[0.10] focus:border-amber-500 focus:bg-white/[0.14]"
            }`}
          />
        </motion.div>

        <div className="grid grid-cols-2 gap-1 rounded-full border border-white/[0.12] bg-black/30 p-1">
          {(
            [
              { id: "DINE_IN", label: "Dine In", icon: Flame },
              { id: "TAKEAWAY", label: "Takeaway", icon: ShoppingBag },
            ] as const
          ).map((t) => {
            const active = orderType === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setOrderType(t.id)}
                className={`relative flex h-9 items-center justify-center gap-1.5 rounded-full text-xs transition-colors ${
                  active
                    ? "lg-capsule-rest font-semibold text-white"
                    : "font-medium text-white/70 hover:text-white"
                }`}
              >
                <span className="relative z-10 flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5" strokeWidth={active ? 1.9 : 1.6} />
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cart Items */}
      <div className="scrollbar-thin min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-hidden pr-1">
        {cartItems.length === 0 ? (
          <div className="flex h-full min-h-[140px] flex-col items-center justify-center py-6 text-center">
            <Coffee className="mb-2 h-6 w-6 text-white/45" strokeWidth={1.5} />
            <p className="text-xs font-medium text-white/65">
              Belum ada menu dipilih
            </p>
            <p className="mt-0.5 max-w-[210px] text-xs text-white/55">
              Pilih menu lalu isi nomor stand pelanggan
            </p>
          </div>
        ) : (
          cartItems.map((ci) => {
            const varSummary = Object.entries(ci.selectedVariants)
              .filter(([g]) => g !== "Paket")
              .map(([, v]) => v)
              .join(", ");
            const subNote = [varSummary, ci.notes]
              .filter(Boolean)
              .join(" · ");
            const isEditingNote = editingNoteKey === ci.key;
            const quickChips = isEditingNote
              ? getQuickNoteChips(ci.name, ci.categoryType, ci.description)
              : [];

            return (
              <div
                key={ci.key}
                className="ethereal-card-soft rounded-2xl p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-sm font-semibold text-white">
                      {ci.name}
                    </div>
                    {subNote && (
                      <div className="mt-0.5 text-xs text-amber-200/85">
                        {subNote}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (isEditingNote) setEditingNoteKey(null);
                      removeItem(ci.key);
                    }}
                    aria-label="Hapus item"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white/55 transition-colors hover:bg-red-500/12 hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1 rounded-full bg-white/[0.08] p-0.5">
                      <button
                        type="button"
                        onClick={() => updateQty(ci.key, -1)}
                        aria-label={`Kurangi ${ci.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/[0.10] active:scale-[0.95]"
                      >
                        <Minus className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-semibold tabular-nums text-white">
                        {ci.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(ci.key, 1)}
                        aria-label={`Tambah ${ci.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0e1017] transition-colors active:scale-[0.95]"
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (isEditingNote) {
                          updateNotes(ci.key, noteDraft.trim());
                          setEditingNoteKey(null);
                        } else {
                          setEditingNoteKey(ci.key);
                          setNoteDraft(ci.notes);
                        }
                      }}
                      className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                        isEditingNote
                          ? "border-amber-400/60 bg-amber-400/20 text-amber-200"
                          : ci.notes
                          ? "border-amber-400/35 bg-amber-400/10 text-amber-200/90 hover:bg-amber-400/20"
                          : "border-white/[0.12] bg-white/[0.06] text-white/70 hover:bg-white/[0.12] hover:text-white"
                      }`}
                    >
                      <Pencil className="h-3 w-3" strokeWidth={1.7} />
                      <span>{ci.notes ? "Edit" : "Catatan"}</span>
                    </button>
                  </div>

                  <div className="font-mono text-xs font-semibold tabular-nums text-amber-300">
                    {formatRupiah(ci.unitPrice * ci.quantity)}
                  </div>
                </div>

                {isEditingNote && (
                  <div className="mt-2.5 space-y-2 border-t border-white/[0.10] pt-2.5">
                    {quickChips.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {quickChips.map((chip) => {
                          const selected = hasNoteChip(noteDraft, chip.label);
                          return (
                            <button
                              key={chip.label}
                              type="button"
                              onClick={() =>
                                setNoteDraft((prev) =>
                                  toggleNoteChip(prev, chip, quickChips)
                                )
                              }
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                selected
                                  ? "border-amber-400 bg-amber-400/20 text-amber-200"
                                  : "border-white/[0.14] bg-white/[0.07] text-white/75 hover:bg-white/[0.14] hover:text-white"
                              }`}
                            >
                              {selected ? "✓ " : "+ "}
                              {chip.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            updateNotes(ci.key, noteDraft.trim());
                            setEditingNoteKey(null);
                          } else if (e.key === "Escape") {
                            setEditingNoteKey(null);
                          }
                        }}
                        placeholder="Ketik catatan (misal: sambal pisah)..."
                        className="h-8 min-w-0 flex-1 rounded-xl border border-white/[0.16] bg-black/30 px-2.5 text-xs text-white placeholder-white/40 outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          updateNotes(ci.key, noteDraft.trim());
                          setEditingNoteKey(null);
                        }}
                        aria-label="Simpan catatan"
                        className="flex h-8 shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-2.5 text-[11px] font-semibold text-[#1c1306] transition-colors hover:bg-amber-300"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                        <span>Simpan</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Warm Amber Gold Checkout Card */}
      <div className="mt-3 pt-2">
        <div className="ethereal-hero-mint rounded-[22px] p-4">
          <div className="flex items-baseline justify-between">
            <div>
              <div className="font-mono text-[11px] font-medium text-[#1c1306]/70 tabular-nums">
                {cartItems.length} item · {totalQty} qty
              </div>
              <div className="font-display text-sm font-semibold text-[#1c1306]">
                Grand total
              </div>
            </div>
            <span className="font-mono text-2xl font-semibold tabular-nums text-[#1c1306]">
              {formatRupiah(grandTotal)}
            </span>
          </div>

          <button
            type="button"
            disabled={cartItems.length === 0}
            onClick={handleProceedPayment}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1c1306] text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2a1d0a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Banknote className="h-4 w-4" strokeWidth={1.6} />
            <span>Bayar (Cash / QRIS)</span>
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen w-full flex-col text-white lg:h-screen lg:overflow-hidden">
      {/* Floating Glass Toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="floating-glass pointer-events-none fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 rounded-full px-4 py-2 text-xs font-semibold text-white lg:bottom-6"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* IDENTICAL FLOATING GLASS TOP NAV BAR AS OWNER */}
      <EtherealTopNav
        items={POS_NAV_ITEMS}
        activeId={activeNav}
        onSelect={(id) => setActiveNav(id as "POS" | "HISTORY" | "SHIFT")}
        userName={initialUser.name}
        roleLabel="Kasir POS"
        layoutId="posTopNavPill"
        rightActions={
          <>
            <button
              type="button"
              onClick={() => setShiftModalMode(activeShift ? "close" : "open")}
              className="floating-glass inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 font-mono text-xs font-medium text-white/90 transition-colors hover:text-white sm:px-3.5"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              <span>{activeShift ? `${activeShift.orderCount} order` : "Buka shift"}</span>
            </button>
            {initialUser.role === "OWNER" && (
              <button
                type="button"
                onClick={() => router.push("/owner/dashboard")}
                className="floating-glass inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-white/90 transition-colors hover:text-white active:scale-[0.97]"
              >
                <LayoutDashboard className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span className="hidden md:inline">Owner</span>
              </button>
            )}
          </>
        }
        onLogout={handleLogout}
      />

      {/* MAIN CONTENT */}
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col overflow-hidden px-4 pb-4 pt-1 sm:px-6">
        {activeNav === "POS" && (
          <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:overflow-hidden">
            {/* LEFT-CENTER MENU EXPLORER */}
            <section className="flex min-h-0 min-w-0 flex-1 flex-col lg:overflow-hidden">
              {/* Header + Search + Division Switcher */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
                    Monokrom Menu
                  </h1>
                  <p className="text-xs font-medium text-white/65">
                    {filteredItems.length} item tersedia
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-56 xl:w-64">
                    <Search
                      className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-white/55"
                      strokeWidth={1.6}
                    />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari menu (/)"
                      className="floating-glass h-9 w-full rounded-full pl-9 pr-4 text-xs font-medium text-white placeholder-white/45 outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>

                  <LiquidGlassCapsule
                    items={[
                      { id: "ALL", label: "Semua" },
                      { id: "BEVERAGE", label: "Minuman" },
                      { id: "FOOD", label: "Makanan" },
                    ]}
                    activeId={selectedType}
                    onSelect={(id) => {
                      setSelectedType(id as "ALL" | "BEVERAGE" | "FOOD");
                      setSelectedCatSlug("all");
                    }}
                    size="sm"
                    ariaLabel="Filter divisi menu"
                  />
                </div>
              </div>

              {/* Scrollable Borderless Frosted Glass Category Strip */}
              <GlassCategoryStrip
                className="mb-3"
                activeId={selectedCatSlug}
                onSelect={setSelectedCatSlug}
                items={[
                  { id: "all", label: "Semua", icon: LayoutGrid },
                  ...visibleCategories.map((cat) => ({
                    id: cat.slug,
                    label: cat.name,
                    icon: getCategoryIcon(cat.slug, cat.type),
                  })),
                ]}
              />

              {/* Menu Grid */}
              <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pr-1">
                {loadingMenu ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-28 rounded-[20px] bg-white/[0.07]"
                      />
                    ))}
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="ethereal-card flex h-56 flex-col items-center justify-center rounded-[24px] text-center">
                    <Search className="mb-2 h-6 w-6 text-white/55" strokeWidth={1.5} />
                    <p className="text-sm font-medium text-white/90">
                      Menu tidak ditemukan
                    </p>
                    <p className="mt-0.5 text-xs text-white/55">
                      Coba kata kunci lain atau pilih kategori Semua
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 pb-24 sm:grid-cols-2 lg:pb-4 xl:grid-cols-3">
                    {filteredItems.map(({ item, catName, catType }) => (
                      <PosMenuCard
                        key={item.id}
                        item={item}
                        catName={catName}
                        catType={catType}
                        inCartQty={cartQtyByMenuId.get(item.id) ?? 0}
                        onCardClick={handleMenuCardClick}
                        onQuickAdd={handleQuickAdd}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* RIGHT SIDE GLASS BILLS PANEL (DESKTOP) */}
            <aside
              className="ethereal-card hidden min-h-0 w-full shrink-0 flex-col overflow-hidden rounded-[28px] p-4 lg:flex lg:w-[355px] xl:w-[395px]"
            >
              {renderBillsPanel(false)}
            </aside>

            {/* MOBILE / TABLET (< lg) FIXED BOTTOM CART BAR */}
            <div className="fixed inset-x-3 bottom-0 z-40 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
              <div className="floating-glass flex items-center justify-between gap-3 rounded-full px-4 py-2.5 shadow-2xl">
                <div className="min-w-0">
                  <div className="font-mono text-[11px] font-medium text-white/70 tabular-nums">
                    {totalQty} qty{standNumber.trim() ? ` · Stand #${standNumber.trim()}` : ""}
                  </div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-amber-300">
                    {formatRupiah(grandTotal)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(true)}
                  className="ethereal-hero-mint flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-transform active:scale-[0.98]"
                >
                  <ChevronUp className="h-4 w-4" strokeWidth={1.8} />
                  <span>Lihat Bills / Bayar</span>
                </button>
              </div>
            </div>

            {/* MOBILE / TABLET (< lg) SLIDE-UP BILLS DRAWER */}
            <AnimatePresence>
              {mobileCartOpen && (
                <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    onClick={() => setMobileCartOpen(false)}
                    className="absolute inset-0 bg-black/55 backdrop-blur-sm"
                  />
                  <motion.div
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    exit={{ y: "100%" }}
                    transition={{ duration: 0.24, ease: EASE_OUT }}
                    className="floating-glass-modal relative z-10 flex max-h-[86dvh] w-full flex-col rounded-t-[28px] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
                  >
                    <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25" />
                    {renderBillsPanel(true)}
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* HISTORY TAB */}
        {activeNav === "HISTORY" && (
          <section className="ethereal-card flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] p-6">
            <div className="mb-5 flex shrink-0 flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-semibold text-white">
                  Riwayat shift &amp; cetak ulang
                </h1>
                <p className="text-xs text-white/65">
                  Cetak ulang struk customer atau tiket dapur dan barista
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-white/55"
                  strokeWidth={1.6}
                />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Cari struk atau nomor stand"
                  className="h-9 w-full rounded-full border border-white/[0.14] bg-black/30 pl-9 pr-4 text-xs font-medium text-white placeholder-white/45 outline-none focus:border-amber-400/60 focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
            </div>

            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pr-1">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredHistory.map((ord) => (
                  <div
                    key={ord.id}
                    className="ethereal-card-soft flex flex-col justify-between rounded-[20px] p-4 transition-colors hover:bg-white/[0.10]"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="stand-tag h-8 min-w-8 px-2 text-xs">
                            #{ord.standNumber}
                          </span>
                          <div>
                            <div className="font-mono text-xs font-semibold text-white tabular-nums">
                              {ord.receiptCode}
                            </div>
                            <div className="text-[11px] text-white/55">
                              {formatReceiptDateTime(ord.createdAt)}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                            ord.status === "VOID"
                              ? "bg-red-500/15 text-red-300"
                              : ord.paymentMethod === "QRIS"
                              ? "bg-sky-500/15 text-sky-200"
                              : "bg-amber-500/20 text-amber-200"
                          }`}
                        >
                          {ord.status === "VOID" ? "Void" : ord.paymentMethod}
                        </span>
                      </div>

                      <div className="my-2.5 space-y-1.5 border-y border-white/[0.12] py-2 text-xs text-white/80">
                        {ord.items.map((it) => (
                          <div key={it.id} className="space-y-0.5">
                            <div className="flex justify-between gap-2">
                              <span className="truncate">
                                {it.quantity}x {it.itemNameSnapshot}
                              </span>
                              <span className="shrink-0 font-mono text-white/55 tabular-nums">
                                {formatRupiah(it.lineTotal)}
                              </span>
                            </div>
                            {it.notes && (
                              <div className="pl-3 text-[11px] text-amber-200/75">
                                {it.notes}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div>
                        <div className="text-[11px] text-white/55">
                          {ord.orderType === "DINE_IN" ? "Dine In" : "Takeaway"}
                          {ord.reprintCount > 0 && ` · Reprint ${ord.reprintCount}x`}
                        </div>
                        <div className="font-mono text-sm font-semibold tabular-nums text-white">
                          {formatRupiah(ord.grandTotal)}
                        </div>
                      </div>

                      {ord.status === "PAID" && (
                        <button
                          type="button"
                          disabled={reprintingId === ord.id}
                          onClick={() => handleReprintOrder(ord.id)}
                          className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-[#0e1017] transition-colors hover:bg-amber-400 hover:text-[#1c1306] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Printer className="h-3.5 w-3.5" strokeWidth={1.6} />
                          <span>{reprintingId === ord.id ? "Memuat..." : "Cetak ulang"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* SHIFT TAB */}
        {activeNav === "SHIFT" && (
          <section className="ethereal-card scrollbar-thin flex max-h-full flex-col gap-6 overflow-y-auto rounded-[28px] p-6">
            <div>
              <h1 className="font-display text-2xl font-semibold text-white">
                Manajemen shift kasir
              </h1>
              <p className="mt-1 text-xs text-white/65">
                Rekap uang tunai di laci dan transaksi QRIS pada shift aktif
              </p>

              {activeShift ? (
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="ethereal-card-soft rounded-[20px] p-5">
                    <div className="text-xs font-medium text-white/65">Modal awal laci</div>
                    <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
                      {formatRupiah(activeShift.openingCash)}
                    </div>
                  </div>
                  <div className="ethereal-card-soft edge-glow-amber rounded-[20px] p-5 pl-6">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-white/65">
                      <Banknote className="h-4 w-4 text-amber-300" strokeWidth={1.6} />
                      Penjualan cash
                    </div>
                    <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-amber-300">
                      +{formatRupiah(activeShift.cashSales)}
                    </div>
                  </div>
                  <div className="ethereal-card-soft edge-glow-blue rounded-[20px] p-5 pl-6">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-white/65">
                      <QrCode className="h-4 w-4 text-sky-300" strokeWidth={1.6} />
                      Penjualan QRIS
                    </div>
                    <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-sky-300">
                      {formatRupiah(activeShift.qrisSales)}
                    </div>
                  </div>
                  <div className="ethereal-hero-mint rounded-[20px] p-5">
                    <div className="text-xs font-medium text-[#1c1306]/75">
                      Ekspektasi uang di laci
                    </div>
                    <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1c1306]">
                      {formatRupiah(activeShift.expectedCash)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-8 rounded-2xl border border-dashed border-white/[0.18] bg-white/[0.07] p-8 text-center">
                  <p className="text-sm font-medium text-white/80">
                    Shift belum dibuka
                  </p>
                  <button
                    type="button"
                    onClick={() => setShiftModalMode("open")}
                    className="ethereal-hero-mint mt-4 h-9 rounded-full px-5 text-xs font-semibold"
                  >
                    Buka shift sekarang
                  </button>
                </div>
              )}
            </div>

            {activeShift && (
              <div className="ethereal-card-soft flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                <div className="text-xs text-white/65">
                  Shift dimulai{" "}
                  <strong className="font-semibold text-white">
                    {formatReceiptDateTime(activeShift.openedAt)}
                  </strong>{" "}
                  · Total transaksi{" "}
                  <strong className="font-mono font-semibold text-white">
                    {activeShift.orderCount}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => setShiftModalMode("close")}
                  className="h-9 rounded-full bg-white px-5 text-xs font-semibold text-[#0e1017] transition-colors hover:bg-amber-400 hover:text-[#1c1306] active:scale-[0.98]"
                >
                  Tutup shift &amp; hitung kas
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      {/* MODALS */}
      <VariantModal
        open={Boolean(variantTarget)}
        onClose={() => setVariantTarget(null)}
        item={variantTarget?.item ?? null}
        categoryType={variantTarget?.categoryType ?? "BEVERAGE"}
        onConfirm={(payload) => {
          addItem(payload);
          showToast(`+${payload.quantity} ${payload.name}`);
        }}
      />

      <PaymentModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        standNumber={standNumber.trim()}
        orderType={orderType}
        grandTotal={grandTotal}
        submitting={submittingOrder}
        onConfirmPayment={handleConfirmPayment}
      />

      <ThermalReceiptsModal
        open={Boolean(receiptModalOrder)}
        onClose={() => setReceiptModalOrder(null)}
        order={receiptModalOrder}
        isReprint={receiptIsReprint}
      />

      <ShiftModal
        open={Boolean(shiftModalMode)}
        mode={shiftModalMode ?? "open"}
        userRole={initialUser.role}
        activeShift={activeShift}
        cashierName={initialUser.name}
        onClose={() => setShiftModalMode(null)}
        onSubmitOpen={handleOpenShift}
        onSubmitClose={handleCloseShift}
      />
    </div>
  );
}
