"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, Clock, Coffee, Download, Receipt, Store } from "lucide-react";
import { OrderDTO, SessionUser } from "@/types/pos";
import { useCartStore } from "@/store/cartStore";
import { EtherealTopNav, TopNavItem } from "@/components/layout/EtherealTopNav";
import { AnalyticsData, OwnerAnalyticsView } from "./OwnerAnalyticsView";
import { OwnerTransactionsView } from "./OwnerTransactionsView";
import { OwnerMenuView } from "./OwnerMenuView";
import { OwnerShiftsUsersView } from "./OwnerShiftsUsersView";
import { ThermalReceiptsModal } from "@/components/pos/ThermalReceiptsModal";

interface OwnerShellProps {
  initialUser: SessionUser;
}

type OwnerTab = "DASHBOARD" | "TRANSACTIONS" | "MENU" | "SHIFTS";

const OWNER_NAV_ITEMS: TopNavItem[] = [
  { id: "DASHBOARD", label: "Dashboard", icon: BarChart3 },
  { id: "TRANSACTIONS", label: "Transaksi", icon: Receipt },
  { id: "MENU", label: "Menu & Stok", icon: Coffee },
  { id: "SHIFTS", label: "Shift & Kasir", icon: Clock },
];

export function OwnerShell({ initialUser }: OwnerShellProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<OwnerTab>("DASHBOARD");
  const [range, setRange] = useState<"today" | "7d" | "30d">("7d");
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [inspectOrder, setInspectOrder] = useState<OrderDTO | null>(null);
  const analyticsCacheRef = useRef<Partial<Record<"today" | "7d" | "30d", AnalyticsData>>>({});

  const fetchAnalytics = useCallback(async (forceRefresh = false) => {
    const cached = analyticsCacheRef.current[range];
    if (cached && !forceRefresh) {
      setAnalytics(cached);
      setLoadingAnalytics(false);
    } else if (!analyticsCacheRef.current.today && !analyticsCacheRef.current["7d"] && !analyticsCacheRef.current["30d"]) {
      setLoadingAnalytics(true);
    }

    try {
      const res = await fetch(`/api/owner/analytics?range=${range}`);
      if (res.ok) {
        const data: AnalyticsData = await res.json();
        analyticsCacheRef.current[range] = data;
        setAnalytics(data);
      }
    } finally {
      setLoadingAnalytics(false);
    }
  }, [range]);

  useEffect(() => {
    router.prefetch("/pos");
  }, [router]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  async function handleLogout() {
    useCartStore.getState().clearCart();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen w-full text-white">
      <EtherealTopNav
        items={OWNER_NAV_ITEMS}
        activeId={activeTab}
        onSelect={(id) => setActiveTab(id as OwnerTab)}
        userName={initialUser.name}
        roleLabel="Owner"
        layoutId="ownerTopNavPill"
        rightActions={
          <>
            <a
              href={`/api/owner/export?range=${range}`}
              title="Export CSV"
              aria-label="Export CSV"
              className="floating-glass inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-white/85 transition-colors hover:text-white sm:px-3.5"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span className="hidden sm:inline">Export</span>
            </a>
            <button
              type="button"
              onClick={() => router.push("/pos")}
              title="Buka Mode Kasir"
              className="floating-glass inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-white/85 transition-colors hover:text-white active:scale-[0.97]"
            >
              <Store className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span className="hidden md:inline">Mode Kasir</span>
            </button>
          </>
        }
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-[1440px] px-4 pb-12 pt-2 sm:px-6">
        {activeTab === "DASHBOARD" && (
          <OwnerAnalyticsView
            data={analytics}
            loading={loadingAnalytics}
            range={range}
            onRangeChange={setRange}
            onInspectOrder={(ord) => setInspectOrder(ord)}
            onOpenPos={() => router.push("/pos")}
            onOpenTransactions={() => setActiveTab("TRANSACTIONS")}
          />
        )}

        {activeTab === "TRANSACTIONS" && (
          <OwnerTransactionsView
            onInspectOrder={(ord) => setInspectOrder(ord)}
            onDataMutated={() => {
              analyticsCacheRef.current = {};
              fetchAnalytics(true);
            }}
          />
        )}

        {activeTab === "MENU" && <OwnerMenuView />}

        {activeTab === "SHIFTS" && <OwnerShiftsUsersView />}
      </main>

      <ThermalReceiptsModal
        open={Boolean(inspectOrder)}
        onClose={() => setInspectOrder(null)}
        order={inspectOrder}
        isReprint
      />
    </div>
  );
}
