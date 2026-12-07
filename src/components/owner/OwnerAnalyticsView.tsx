"use client";

import React, { memo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Store,
} from "lucide-react";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { LiquidGlassCapsule } from "@/components/ui/LiquidGlassCapsule";
import { formatReceiptDateTime, formatRupiah } from "@/lib/format";
import { OrderDTO } from "@/types/pos";

export interface AnalyticsData {
  range: string;
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    avgOrderValue: number;
    totalItemsSold: number;
    revenueGrowth: number;
    orderGrowth: number;
    busiestHour: string;
  };
  revenueFlow: { label: string; revenue: number; orders: number }[];
  paymentSplit: { name: string; value: number; count: number; percentage: number }[];
  divisionSplit: { name: string; value: number; qty: number; percentage: number }[];
  categoryBreakdown: { name: string; type: string; revenue: number; qty: number }[];
  orderTypeSplit: { name: string; count: number; revenue: number; percentage: number }[];
  peakHours: { hour: string; orders: number; revenue: number }[];
  topMenus: { name: string; type: string; qty: number; revenue: number }[];
  slowMenus: { name: string; category: string; qty: number; revenue: number }[];
  liveShifts: {
    id: number;
    cashierName: string;
    openedAt: string;
    openingCash: number;
    cashSales: number;
    qrisSales: number;
    expectedCash: number;
    orderCount: number;
  }[];
  cashierPerformance: { name: string; orders: number; revenue: number }[];
  recentOrders: OrderDTO[];
}

interface OwnerAnalyticsViewProps {
  data: AnalyticsData | null;
  loading: boolean;
  range: "today" | "7d" | "30d";
  onRangeChange: (r: "today" | "7d" | "30d") => void;
  onInspectOrder: (order: OrderDTO) => void;
  onOpenPos: () => void;
  onOpenTransactions: () => void;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const DONUT_PAYMENT_COLORS = ["#A78BFA", "#FBBF24"]; // Lavender (QRIS) & Warm Amber Gold (Cash)
const DONUT_DIVISION_COLORS = ["#F59E0B", "#38BDF8"]; // Caramel Amber (Minuman) & Ice Blue (Makanan)

function FloatingGlassTooltip({
  active,
  payload,
  label,
  isCurrency = true,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number }>;
  label?: string;
  isCurrency?: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      data-no-lg="1"
      className="rounded-2xl border border-white/20 bg-[#0e1017]/95 px-3.5 py-2.5 text-xs text-white shadow-xl"
    >
      {label && <div className="mb-1 font-medium text-white/65">{label}</div>}
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center justify-between gap-4 font-mono tabular-nums">
          <span className="text-white/65">{entry.name}</span>
          <span className="font-semibold text-white">
            {isCurrency ? formatRupiah(Number(entry.value ?? 0)) : `${entry.value ?? 0}`}
          </span>
        </div>
      ))}
    </div>
  );
}

export const OwnerAnalyticsView = memo(function OwnerAnalyticsView({
  data,
  loading,
  range,
  onRangeChange,
  onInspectOrder,
  onOpenPos,
  onOpenTransactions,
}: OwnerAnalyticsViewProps) {
  const [flowMetric, setFlowMetric] = useState<"revenue" | "orders">("revenue");
  const [splitTab, setSplitTab] = useState<"payment" | "division">("payment");
  const [menuTab, setMenuTab] = useState<"top" | "slow">("top");
  const [activeStackId, setActiveStackId] = useState<"shift" | "qris" | "cash">("shift");
  const [hoveredStackId, setHoveredStackId] = useState<"shift" | "qris" | "cash" | null>(null);
  const [selectedShiftIdx, setSelectedShiftIdx] = useState(0);

  if (loading || !data) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="h-52 rounded-[24px] bg-white/[0.07] lg:col-span-5" />
        <div className="h-52 rounded-[24px] bg-white/[0.07] lg:col-span-3" />
        <div className="h-[460px] rounded-[24px] bg-white/[0.07] lg:col-span-4 lg:row-span-2" />
      </div>
    );
  }

  const maxFlowVal = Math.max(
    1,
    ...data.revenueFlow.map((r) => (flowMetric === "revenue" ? r.revenue : r.orders))
  );
  const dineInPct = data.orderTypeSplit.find((t) => t.name === "Dine In")?.percentage ?? 0;
  const takeawayPct = 100 - dineInPct;
  const safeShiftIdx =
    data.liveShifts.length > 0 ? selectedShiftIdx % data.liveShifts.length : 0;
  const primaryShift = data.liveShifts[safeShiftIdx];
  const activeSplitData = splitTab === "payment" ? data.paymentSplit : data.divisionSplit;
  const activeSplitColors =
    splitTab === "payment" ? DONUT_PAYMENT_COLORS : DONUT_DIVISION_COLORS;

  return (
    <div className="space-y-4">
      {/* Page Title & Liquid Glass Capsule Range Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          My Dashboard
        </h1>

        <LiquidGlassCapsule
          items={[
            { id: "today", label: "Hari ini" },
            { id: "7d", label: "7 hari" },
            { id: "30d", label: "30 hari" },
          ]}
          activeId={range}
          onSelect={(id) => onRangeChange(id as "today" | "7d" | "30d")}
          size="sm"
          ariaLabel="Rentang waktu analitik"
        />
      </div>

      {/* MAIN BENTO GRID: LEFT 8 COLS + RIGHT 4 COLS (Matching Ethereal Reference) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 xl:items-start">
        {/* LEFT 8 COLUMNS */}
        <div className="space-y-4 xl:col-span-8">
          {/* ROW 1: HERO MINT CARD + 2 STACKED KPI CARDS */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Mint-to-Lime Luminous Hero Card */}
            <div className="ethereal-hero-mint flex flex-col justify-between rounded-[24px] p-6 md:col-span-7">
              <div>
                <div className="text-sm font-medium text-[#0b0d14]/75">
                  Total omzet
                </div>
                <div className="mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#0b0d14] sm:text-4xl">
                  <AnimatedCounter
                    value={data.kpis.totalRevenue}
                    formatter={(v) => formatRupiah(v)}
                  />
                </div>
                <p className="mt-2 text-xs font-medium text-[#0b0d14]/70">
                  {data.kpis.revenueGrowth >= 0 ? "+" : ""}
                  {data.kpis.revenueGrowth}% dibanding periode sebelumnya ·{" "}
                  {data.kpis.totalItemsSold} item terjual
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenPos}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b0d14] px-5 text-xs font-medium text-white transition-colors hover:bg-[#1c1f2b] active:scale-[0.98]"
                >
                  <Store className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Buka kasir
                </button>
                <a
                  href={`/api/owner/export?range=${range}`}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-white/85 px-5 text-xs font-medium text-[#0b0d14] transition-colors hover:bg-white active:scale-[0.98]"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Export CSV
                </a>
              </div>
            </div>

            {/* 2 Stacked Stat Cards with Selective Edge-Lit Glows */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:col-span-5 md:grid-cols-1">
              <div className="ethereal-card edge-glow-amber flex flex-col justify-between rounded-[22px] p-5 pl-6">
                <div className="text-xs font-medium text-white/65">Total transaksi</div>
                <div className="mt-2 flex items-end justify-between gap-2">
                  <div>
                    <AnimatedCounter
                      value={data.kpis.totalOrders}
                      className="font-mono text-2xl font-semibold tabular-nums text-white"
                    />
                    <div className="mt-0.5 text-[11px] text-white/55">
                      Dine In {dineInPct}% · Takeaway {takeawayPct}%
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums shadow-sm ${
                      data.kpis.orderGrowth < 0
                        ? "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/35"
                        : "bg-amber-400 text-[#1c1306]"
                    }`}
                  >
                    {data.kpis.orderGrowth >= 0 ? "+" : ""}
                    {data.kpis.orderGrowth}%
                  </span>
                </div>
              </div>

              <div className="ethereal-card edge-glow-blue flex flex-col justify-between rounded-[22px] p-5 pl-6">
                <div className="text-xs font-medium text-white/65">Rata-rata order</div>
                <div className="mt-2 flex items-end justify-between gap-2">
                  <div>
                    <AnimatedCounter
                      value={data.kpis.avgOrderValue}
                      formatter={(v) => formatRupiah(v)}
                      className="font-mono text-2xl font-semibold tabular-nums text-white"
                    />
                    <div className="mt-0.5 text-[11px] text-white/55">
                      Jam ramai {data.kpis.busiestHour} WIB
                    </div>
                  </div>
                  <span className="rounded-full bg-sky-300 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-sky-950 shadow-sm">
                    AOV
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ROW 2: REVENUE FLOW (Lavender Bars) + SPLIT DONUT (Cash/QRIS & Minuman/Makanan) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Revenue Flow Card */}
            <div className="ethereal-card min-w-0 rounded-[24px] p-5 md:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-white">
                  Revenue flow
                </h2>
                <div className="flex items-center gap-1.5">
                  <div className="flex rounded-full bg-white/[0.08] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setFlowMetric("revenue")}
                      className={`rounded-full px-3 py-1 font-medium transition-colors ${
                        flowMetric === "revenue"
                          ? "bg-white text-[#0e1017] shadow-sm"
                          : "text-white/65 hover:text-white"
                      }`}
                    >
                      Omzet
                    </button>
                    <button
                      type="button"
                      onClick={() => setFlowMetric("orders")}
                      className={`rounded-full px-3 py-1 font-medium transition-colors ${
                        flowMetric === "orders"
                          ? "bg-white text-[#0e1017] shadow-sm"
                          : "text-white/65 hover:text-white"
                      }`}
                    >
                      Order
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenTransactions}
                    aria-label="Lihat semua transaksi"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#0e1017] transition-transform active:scale-95"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              <div className="h-[220px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={data.revenueFlow}
                    margin={{ top: 10, right: 8, left: 2, bottom: 2 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="rgba(255,255,255,0.10)"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={46}
                      tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) =>
                        flowMetric === "revenue"
                          ? v >= 1000000
                            ? `${(v / 1000000).toFixed(1)}jt`
                            : `${Math.round(v / 1000)}k`
                          : String(v)
                      }
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(255,255,255,0.06)", radius: 12 }}
                      content={
                        <FloatingGlassTooltip isCurrency={flowMetric === "revenue"} />
                      }
                    />
                    <Bar
                      dataKey={flowMetric}
                      name={flowMetric === "revenue" ? "Omzet" : "Order"}
                      radius={[12, 12, 6, 6]}
                      maxBarSize={44}
                      animationDuration={260}
                      animationEasing="ease-out"
                    >
                      {data.revenueFlow.map((entry, index) => {
                        const val =
                          flowMetric === "revenue" ? entry.revenue : entry.orders;
                        const isPeak = val === maxFlowVal && val > 0;
                        return (
                          <Cell
                            key={index}
                            fill={isPeak ? "#F59E0B" : "#8B5CF6"}
                            fillOpacity={isPeak ? 1 : 0.65}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Split Donut Card (Cash/QRIS & Minuman/Makanan) */}
            <div className="ethereal-card flex min-w-0 flex-col justify-between rounded-[24px] p-5 md:col-span-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-white">
                  Sales split
                </h2>
                <div className="flex rounded-full bg-white/[0.08] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSplitTab("payment")}
                    className={`rounded-full px-2.5 py-1 font-medium transition-colors ${
                      splitTab === "payment"
                        ? "bg-white text-[#0e1017] shadow-sm"
                        : "text-white/65 hover:text-white"
                    }`}
                  >
                    Bayar
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitTab("division")}
                    className={`rounded-full px-2.5 py-1 font-medium transition-colors ${
                      splitTab === "division"
                        ? "bg-white text-[#0e1017] shadow-sm"
                        : "text-white/65 hover:text-white"
                    }`}
                  >
                    Divisi
                  </button>
                </div>
              </div>

              <div className="relative mx-auto my-1 h-[155px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={activeSplitData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={66}
                      paddingAngle={4}
                      stroke="none"
                      animationDuration={260}
                      animationEasing="ease-out"
                    >
                      {activeSplitData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={activeSplitColors[idx % activeSplitColors.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<FloatingGlassTooltip isCurrency />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-medium text-white/55">
                    {activeSplitData[0]?.name}
                  </span>
                  <span className="font-mono text-lg font-semibold tabular-nums text-white">
                    {activeSplitData[0]?.percentage ?? 0}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {activeSplitData.map((row, idx) => (
                  <div
                    key={row.name}
                    className="ethereal-card-soft rounded-xl px-3 py-2"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/65">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          backgroundColor:
                            activeSplitColors[idx % activeSplitColors.length],
                        }}
                      />
                      <span>{row.name}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-white">
                      {formatRupiah(row.value)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ROW 3: PEAK HOURS AREA + CATEGORY BREAKDOWN */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="ethereal-card min-w-0 rounded-[24px] p-5 md:col-span-6">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Peak hours
                  </h2>
                  <p className="text-[11px] text-white/65">
                    Kepadatan order 10.00–23.00 WIB
                  </p>
                </div>
                <span className="rounded-full bg-amber-500/18 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                  {data.kpis.busiestHour}
                </span>
              </div>
              <div className="h-[185px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart
                    data={data.peakHours}
                    margin={{ top: 8, right: 10, left: -12, bottom: 2 }}
                  >
                    <defs>
                      <linearGradient id="etherealPeakGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.38} />
                        <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="rgba(255,255,255,0.10)"
                    />
                    <XAxis
                      dataKey="hour"
                      interval={1}
                      tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      width={32}
                      tick={{ fill: "rgba(255,255,255,0.65)", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip content={<FloatingGlassTooltip isCurrency={false} />} />
                    <Area
                      type="monotone"
                      dataKey="orders"
                      name="Order"
                      stroke="#D97706"
                      strokeWidth={2.2}
                      fill="url(#etherealPeakGrad)"
                      animationDuration={260}
                      animationEasing="ease-out"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="ethereal-card min-w-0 rounded-[24px] p-5 md:col-span-6">
              <div className="mb-3">
                <h2 className="font-display text-base font-semibold text-white">
                  Kategori teratas
                </h2>
                <p className="text-[11px] text-white/65">
                  Kontribusi omzet per kategori menu
                </p>
              </div>
              <div className="h-[185px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={data.categoryBreakdown.slice(0, 6)}
                    layout="vertical"
                    margin={{ top: 2, right: 12, left: 4, bottom: 2 }}
                  >
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={120}
                      tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(255,255,255,0.06)" }}
                      content={<FloatingGlassTooltip isCurrency />}
                    />
                    <Bar
                      dataKey="revenue"
                      name="Omzet"
                      fill="#8B5CF6"
                      radius={[0, 8, 8, 0]}
                      barSize={14}
                      animationDuration={260}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* ROW 4: RECENT TRANSACTIONS */}
          <div className="ethereal-card rounded-[24px] p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <h2 className="font-display text-base font-semibold text-white">
                  Recent transactions
                </h2>
                <span className="font-mono text-xs text-white/55">
                  {data.recentOrders.length}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenTransactions}
                className="inline-flex items-center gap-1 text-xs font-medium text-white/65 transition-colors hover:text-white"
              >
                Lihat semua
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            </div>

            <div className="space-y-2">
              {data.recentOrders.slice(0, 6).map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => onInspectOrder(ord)}
                  className="ethereal-card-soft flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:bg-white/[0.12] active:scale-[0.99]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="stand-tag h-8 min-w-8 shrink-0 px-2 text-xs">
                      #{ord.standNumber}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-semibold text-white tabular-nums">
                        {ord.receiptCode}
                      </div>
                      <div className="truncate text-[11px] text-white/55">
                        {ord.user.name} · {formatReceiptDateTime(ord.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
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
                    <span className="w-20 text-right font-mono text-sm font-semibold tabular-nums text-white sm:w-24">
                      {formatRupiah(ord.grandTotal)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT 4 COLUMNS — ETHEREAL WALLET POCKET LAYOUT */}
        {/* Note: no backdrop-filter on outer wrapper so child .liquid-glass-pocket cleanly blurs & refracts the stacked cards */}
        <div
          data-no-lg="1"
          className="isolate flex flex-col overflow-hidden rounded-[26px] border border-white/[0.16] bg-[#0e1018]/72 shadow-[0_18px_44px_rgba(0,0,0,0.4)] xl:col-span-4"
        >
          {/* Top Header inside Right Panel */}
          <div className="flex items-center justify-between gap-2 px-5 pt-5">
            <div className="flex items-baseline gap-2">
              <h2 className="font-display text-base font-semibold text-white">
                Live shift &amp; kas
              </h2>
              <span className="font-mono text-xs text-white/55">
                {data.liveShifts.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {data.liveShifts.length > 1 && (
                <div className="flex items-center gap-0.5 rounded-full bg-white/[0.1] p-0.5">
                  <button
                    type="button"
                    aria-label="Shift sebelumnya"
                    onClick={() =>
                      setSelectedShiftIdx((prev) =>
                        (prev - 1 + data.liveShifts.length) % data.liveShifts.length
                      )
                    }
                    className="flex h-6 w-6 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/[0.14] hover:text-white"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.7} />
                  </button>
                  <span className="px-1 font-mono text-[10px] font-semibold tabular-nums text-white/85">
                    {safeShiftIdx + 1}/{data.liveShifts.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Shift berikutnya"
                    onClick={() =>
                      setSelectedShiftIdx((prev) => (prev + 1) % data.liveShifts.length)
                    }
                    className="flex h-6 w-6 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/[0.14] hover:text-white"
                  >
                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                  </button>
                </div>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#0e1017] shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                {primaryShift ? "Shift aktif" : "Belum buka"}
              </span>
            </div>
          </div>

          {/* Wallet Stage: Narrower Stacked Cards tucked behind Wider Seamless Liquid Glass Sheet */}
          {(() => {
            const stackCards = [
              {
                id: "cash" as const,
                title: "Cash Masuk",
                topRight: formatRupiah(primaryShift?.cashSales ?? 0),
                bg: "bg-gradient-to-r from-[#f59e0b] to-[#fde68a]",
                textClass: "text-[#120d06]",
                pocketLabel: "Total cash masuk shift ini",
                pocketValue: formatRupiah(primaryShift?.cashSales ?? 0),
                pocketLeft: `Kasir: ${primaryShift?.cashierName ?? "Belum ada"}`,
                pocketRight: `Laci ${formatRupiah(primaryShift?.expectedCash ?? 0)}`,
              },
              {
                id: "qris" as const,
                title: "QRIS Masuk",
                topRight: formatRupiah(primaryShift?.qrisSales ?? 0),
                bg: "bg-gradient-to-r from-[#38bdf8] to-[#818cf8]",
                textClass: "text-[#0b0d14]",
                pocketLabel: "Total QRIS masuk shift ini",
                pocketValue: formatRupiah(primaryShift?.qrisSales ?? 0),
                pocketLeft: "Non-tunai · Terverifikasi",
                pocketRight: `Kasir: ${primaryShift?.cashierName ?? "Belum ada"}`,
              },
              {
                id: "shift" as const,
                title: "MONOKROM SHIFT",
                topRight: primaryShift ? `${primaryShift.orderCount} order` : "0 order",
                bg: "bg-gradient-to-br from-[#a78bfa] via-[#818cf8] to-[#6366f1]",
                textClass: "text-white",
                pocketLabel: "Ekspektasi uang di laci",
                pocketValue: formatRupiah(primaryShift?.expectedCash ?? 0),
                pocketLeft: `Kasir: ${primaryShift?.cashierName ?? "Belum ada"}`,
                pocketRight: `Modal ${formatRupiah(primaryShift?.openingCash ?? 0)}`,
              },
            ];

            const inactiveIds = stackCards
              .filter((c) => c.id !== activeStackId)
              .map((c) => c.id);
            const activeCard =
              stackCards.find((c) => c.id === activeStackId) ?? stackCards[2];

            return (
              <div className="relative mt-2 flex flex-1 flex-col select-none">
                {/* Stacked Cards (inset horizontally so the glass sheet wraps wider over them) */}
                <div className="relative mx-5 h-[220px]">
                  {stackCards.map((card) => {
                    const isFront = card.id === activeStackId;
                    const slotIndex = isFront ? 2 : inactiveIds.indexOf(card.id);
                    const isHovered = hoveredStackId === card.id;

                    const baseY = slotIndex === 0 ? 14 : slotIndex === 1 ? 48 : 82;
                    const baseScale = slotIndex === 0 ? 0.9 : slotIndex === 1 ? 0.95 : 1;
                    const yOffset = !isFront && isHovered ? baseY - 14 : baseY;
                    const scaleVal =
                      !isFront && isHovered ? baseScale + 0.015 : baseScale;

                    return (
                      <motion.button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          setActiveStackId(card.id);
                          setHoveredStackId(null);
                        }}
                        onMouseEnter={() => setHoveredStackId(card.id)}
                        onMouseLeave={() =>
                          setHoveredStackId((prev) => (prev === card.id ? null : prev))
                        }
                        animate={{
                          y: yOffset,
                          scale: scaleVal,
                          opacity: slotIndex === 0 ? 0.94 : 1,
                        }}
                        whileTap={{ scale: scaleVal - 0.012 }}
                        transition={{ duration: 0.28, ease: EASE_OUT }}
                        style={{ zIndex: (slotIndex + 1) * 10 }}
                        className={`absolute inset-x-0 top-0 flex h-[178px] w-full origin-top cursor-pointer flex-col items-stretch justify-start rounded-[22px] px-5 pt-3.5 text-left shadow-lg focus:outline-none ${card.bg} ${card.textClass}`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span
                            className={`font-display font-semibold tracking-wide ${
                              isFront ? "text-sm" : "text-xs"
                            }`}
                          >
                            {card.title}
                          </span>
                          <span className="font-mono text-xs font-semibold tabular-nums opacity-90">
                            {card.topRight}
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                {/* SEAMLESS FULL-WIDTH CRYSTAL LIQUID GLASS WALLET SHEET */}
                <div
                  style={{ zIndex: 40 }}
                  className="liquid-glass-pocket relative -mt-[94px] flex flex-1 flex-col justify-between rounded-t-[26px] px-5 pb-5 pt-5 text-white"
                >
                  {/* Active Card Info inside the Glass Rim */}
                  <div>
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeCard.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                      >
                        <div className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-white">
                          {activeCard.pocketValue}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-xs font-medium text-white/80">
                          <span>{activeCard.pocketLabel}</span>
                          <span className="font-mono">{activeCard.pocketRight}</span>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                          <span className="text-xs font-medium text-white/65">
                            {activeCard.pocketLeft}
                          </span>
                          <div className="flex items-center gap-1">
                            {stackCards.map((c) => {
                              const active = c.id === activeStackId;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => setActiveStackId(c.id)}
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                                    active
                                      ? "bg-white text-[#0e1017] shadow-sm"
                                      : "bg-white/[0.10] text-white/80 hover:text-white"
                                  }`}
                                >
                                  {c.id === "cash"
                                    ? "Cash"
                                    : c.id === "qris"
                                    ? "QRIS"
                                    : "Shift"}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Top Menus / Slow Menus List seamlessly inside the lower wallet sheet */}
                  <div className="mt-6 flex-1">
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex items-baseline gap-2">
                        <h3 className="font-display text-sm font-semibold text-white">
                          {menuTab === "top" ? "Menu terlaris" : "Menu kurang laku"}
                        </h3>
                        <span className="font-mono text-xs text-white/55">
                          {menuTab === "top" ? data.topMenus.slice(0, 5).length : data.slowMenus.length}
                        </span>
                      </div>
                      <div className="flex rounded-full bg-white/[0.08] p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setMenuTab("top")}
                          className={`rounded-full px-2.5 py-0.5 font-medium transition-colors ${
                            menuTab === "top"
                              ? "bg-white text-[#0e1017] shadow-sm"
                              : "text-white/65 hover:text-white"
                          }`}
                        >
                          Top
                        </button>
                        <button
                          type="button"
                          onClick={() => setMenuTab("slow")}
                          className={`rounded-full px-2.5 py-0.5 font-medium transition-colors ${
                            menuTab === "slow"
                              ? "bg-white text-[#0e1017] shadow-sm"
                              : "text-white/65 hover:text-white"
                          }`}
                        >
                          Slow
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {menuTab === "top"
                        ? data.topMenus.slice(0, 5).map((m, idx) => (
                            <div
                              key={m.name}
                              className="ethereal-card-soft flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl font-mono text-[11px] font-semibold ${
                                    idx === 0
                                      ? "bg-amber-400 text-[#1c1306]"
                                      : idx === 1
                                      ? "bg-violet-300 text-violet-950"
                                      : "bg-white/[0.08] text-white/80"
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <div className="truncate font-semibold text-white">
                                    {m.name}
                                  </div>
                                  <div className="font-mono text-[11px] text-white/55 tabular-nums">
                                    {m.qty} terjual
                                  </div>
                                </div>
                              </div>
                              <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-white">
                                {formatRupiah(m.revenue)}
                              </span>
                            </div>
                          ))
                        : data.slowMenus.map((m) => (
                            <div
                              key={m.name}
                              className="ethereal-card-soft flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-white">
                                  {m.name}
                                </div>
                                <div className="text-[11px] text-white/55">
                                  {m.category}
                                </div>
                              </div>
                              <span className="shrink-0 rounded-full bg-red-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-red-300">
                                {m.qty}x
                              </span>
                            </div>
                          ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
});
