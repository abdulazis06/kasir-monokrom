import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWibDateParts, getWibStartOfDay } from "@/lib/format";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const rawRange = searchParams.get("range") || "7d";
    const range = rawRange === "today" || rawRange === "30d" ? rawRange : "7d";

    let startCurrent: Date;
    let startPrevious: Date;

    if (range === "today") {
      startCurrent = getWibStartOfDay(0);
      startPrevious = getWibStartOfDay(1);
    } else if (range === "30d") {
      startCurrent = getWibStartOfDay(29);
      startPrevious = getWibStartOfDay(59);
    } else {
      startCurrent = getWibStartOfDay(6);
      startPrevious = getWibStartOfDay(13);
    }

    const [currentOrders, prevOrders, allMenuItems, activeShifts, recentOrders] =
      await Promise.all([
        prisma.order.findMany({
          where: {
            createdAt: { gte: startCurrent },
            status: "PAID",
          },
          include: {
            items: { include: { menuItem: { include: { category: true } } } },
            user: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: "asc" },
        }),
        prisma.order.findMany({
          where: {
            createdAt: { gte: startPrevious, lt: startCurrent },
            status: "PAID",
          },
          select: { grandTotal: true, totalQty: true },
        }),
        prisma.menuItem.findMany({
          where: { isArchived: false },
          include: { category: true },
        }),
        prisma.shift.findMany({
          where: { status: "OPEN" },
          include: {
            user: { select: { id: true, name: true, username: true } },
            orders: {
              where: { status: "PAID" },
              select: { grandTotal: true, paymentMethod: true },
            },
          },
        }),
        prisma.order.findMany({
          orderBy: { createdAt: "desc" },
          take: 12,
          include: {
            user: { select: { name: true } },
            items: true,
          },
        }),
      ]);

    // 1. KPIs & Growth
    const totalRevenue = currentOrders.reduce((s, o) => s + o.grandTotal, 0);
    const totalOrders = currentOrders.length;
    const totalItemsSold = currentOrders.reduce((s, o) => s + o.totalQty, 0);
    const avgOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    const prevRevenue = prevOrders.reduce((s, o) => s + o.grandTotal, 0);
    const prevOrderCount = prevOrders.length;
    const revenueGrowth =
      prevRevenue > 0
        ? Number((((totalRevenue - prevRevenue) / prevRevenue) * 100).toFixed(1))
        : totalRevenue > 0
        ? 100
        : 0;
    const orderGrowth =
      prevOrderCount > 0
        ? Number((((totalOrders - prevOrderCount) / prevOrderCount) * 100).toFixed(1))
        : totalOrders > 0
        ? 100
        : 0;

    // Precompute WIB parts per order once
    const orderWibMap = new Map(
      currentOrders.map((o) => [o.id, getWibDateParts(o.createdAt)])
    );

    // 2. Revenue Flow series (hourly WIB for today, daily WIB for 7d/30d)
    const revenueFlow: { label: string; revenue: number; orders: number }[] = [];
    if (range === "today") {
      for (let h = 9; h <= 23; h++) {
        const label = `${String(h).padStart(2, "0")}:00`;
        const bucket = currentOrders.filter((o) => orderWibMap.get(o.id)?.hour === h);
        revenueFlow.push({
          label,
          revenue: bucket.reduce((s, o) => s + o.grandTotal, 0),
          orders: bucket.length,
        });
      }
    } else {
      const days = range === "30d" ? 30 : 7;
      const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
      for (let i = days - 1; i >= 0; i--) {
        const dayParts = getWibDateParts(getWibStartOfDay(i));
        const dayKey = dayParts.dateKey;
        const bucket = currentOrders.filter(
          (o) => orderWibMap.get(o.id)?.dateKey === dayKey
        );
        revenueFlow.push({
          label: `${dayParts.day} ${months[dayParts.month - 1]}`,
          revenue: bucket.reduce((s, o) => s + o.grandTotal, 0),
          orders: bucket.length,
        });
      }
    }

    // 3. Payment Method Split (CASH vs QRIS)
    const cashOrders = currentOrders.filter((o) => o.paymentMethod === "CASH");
    const qrisOrders = currentOrders.filter((o) => o.paymentMethod === "QRIS");
    const cashRevenue = cashOrders.reduce((s, o) => s + o.grandTotal, 0);
    const qrisRevenue = qrisOrders.reduce((s, o) => s + o.grandTotal, 0);
    const paymentSplit = [
      {
        name: "QRIS",
        value: qrisRevenue,
        count: qrisOrders.length,
        percentage: totalRevenue > 0 ? Math.round((qrisRevenue / totalRevenue) * 100) : 0,
      },
      {
        name: "Cash",
        value: cashRevenue,
        count: cashOrders.length,
        percentage: totalRevenue > 0 ? Math.round((cashRevenue / totalRevenue) * 100) : 0,
      },
    ];

    // 4. Division Split (Minuman vs Makanan) & Category Breakdown (with discount proration)
    let bevRevenue = 0;
    let bevQty = 0;
    let foodRevenue = 0;
    let foodQty = 0;

    const categoryMap = new Map<string, { name: string; type: string; revenue: number; qty: number }>();
    const itemSalesMap = new Map<
      string,
      { name: string; type: string; qty: number; revenue: number }
    >();

    for (const order of currentOrders) {
      const netFactor = order.subtotal > 0 ? order.grandTotal / order.subtotal : 1;
      for (const item of order.items) {
        const netLineTotal = item.lineTotal * netFactor;

        if (item.categoryTypeSnapshot === "BEVERAGE") {
          bevRevenue += netLineTotal;
          bevQty += item.quantity;
        } else {
          foodRevenue += netLineTotal;
          foodQty += item.quantity;
        }

        const catName =
          item.menuItem?.category?.name ??
          (item.categoryTypeSnapshot === "BEVERAGE" ? "Minuman" : "Makanan");
        const prevCat = categoryMap.get(catName) ?? {
          name: catName,
          type: item.categoryTypeSnapshot,
          revenue: 0,
          qty: 0,
        };
        prevCat.revenue += netLineTotal;
        prevCat.qty += item.quantity;
        categoryMap.set(catName, prevCat);

        const keyName = item.menuItem?.name ?? item.itemNameSnapshot;
        const prevItem = itemSalesMap.get(keyName) ?? {
          name: keyName,
          type: item.categoryTypeSnapshot,
          qty: 0,
          revenue: 0,
        };
        prevItem.qty += item.quantity;
        prevItem.revenue += netLineTotal;
        itemSalesMap.set(keyName, prevItem);
      }
    }

    const roundedBev = Math.round(bevRevenue);
    const roundedFood = Math.round(foodRevenue);
    const totalItemRev = roundedBev + roundedFood;
    const divisionSplit = [
      {
        name: "Minuman",
        value: roundedBev,
        qty: bevQty,
        percentage: totalItemRev > 0 ? Math.round((roundedBev / totalItemRev) * 100) : 0,
      },
      {
        name: "Makanan",
        value: roundedFood,
        qty: foodQty,
        percentage: totalItemRev > 0 ? Math.round((roundedFood / totalItemRev) * 100) : 0,
      },
    ];

    const categoryBreakdown = Array.from(categoryMap.values())
      .map((c) => ({ ...c, revenue: Math.round(c.revenue) }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    // 5. Order Type Split (Dine In vs Takeaway)
    const dineInOrders = currentOrders.filter((o) => o.orderType === "DINE_IN");
    const takeawayOrders = currentOrders.filter((o) => o.orderType === "TAKEAWAY");
    const orderTypeSplit = [
      {
        name: "Dine In",
        count: dineInOrders.length,
        revenue: dineInOrders.reduce((s, o) => s + o.grandTotal, 0),
        percentage: totalOrders > 0 ? Math.round((dineInOrders.length / totalOrders) * 100) : 0,
      },
      {
        name: "Takeaway",
        count: takeawayOrders.length,
        revenue: takeawayOrders.reduce((s, o) => s + o.grandTotal, 0),
        percentage: totalOrders > 0 ? Math.round((takeawayOrders.length / totalOrders) * 100) : 0,
      },
    ];

    // 6. Peak Hours Traffic (10:00 - 23:00 WIB)
    const peakHours: { hour: string; orders: number; revenue: number }[] = [];
    for (let h = 10; h <= 23; h++) {
      const bucket = currentOrders.filter((o) => orderWibMap.get(o.id)?.hour === h);
      peakHours.push({
        hour: `${String(h).padStart(2, "0")}.00`,
        orders: bucket.length,
        revenue: bucket.reduce((s, o) => s + o.grandTotal, 0),
      });
    }
    const busiestHour = [...peakHours].sort((a, b) => b.orders - a.orders)[0] ?? {
      hour: "20.00",
      orders: 0,
      revenue: 0,
    };

    // 7. Top 8 Best Sellers & Slow Moving
    const sortedItems = Array.from(itemSalesMap.values())
      .map((i) => ({ ...i, revenue: Math.round(i.revenue) }))
      .sort((a, b) => b.qty - a.qty);
    const topMenus = sortedItems.slice(0, 8);

    const soldNames = new Set(itemSalesMap.keys());
    const slowMenus = allMenuItems
      .map((m) => {
        const sold = itemSalesMap.get(m.name);
        return {
          name: m.name,
          category: m.category.name,
          qty: sold?.qty ?? 0,
          revenue: Math.round(sold?.revenue ?? 0),
        };
      })
      .filter((m) => m.qty <= 1 || !soldNames.has(m.name))
      .sort((a, b) => a.qty - b.qty)
      .slice(0, 5);

    // 8. Live Active Shifts
    const liveShifts = activeShifts.map((s) => {
      const cashSales = s.orders
        .filter((o) => o.paymentMethod === "CASH")
        .reduce((acc, o) => acc + o.grandTotal, 0);
      const qrisSales = s.orders
        .filter((o) => o.paymentMethod === "QRIS")
        .reduce((acc, o) => acc + o.grandTotal, 0);
      return {
        id: s.id,
        cashierName: s.user.name,
        openedAt: s.openedAt,
        openingCash: s.openingCash,
        cashSales,
        qrisSales,
        expectedCash: s.openingCash + cashSales,
        orderCount: s.orders.length,
      };
    });

    // 9. Cashier Performance Leaderboard
    const cashierMap = new Map<string, { name: string; orders: number; revenue: number }>();
    for (const o of currentOrders) {
      const c = cashierMap.get(o.user.name) ?? { name: o.user.name, orders: 0, revenue: 0 };
      c.orders += 1;
      c.revenue += o.grandTotal;
      cashierMap.set(o.user.name, c);
    }
    const cashierPerformance = Array.from(cashierMap.values()).sort(
      (a, b) => b.revenue - a.revenue
    );

    return NextResponse.json({
      range,
      kpis: {
        totalRevenue,
        totalOrders,
        avgOrderValue,
        totalItemsSold,
        revenueGrowth,
        orderGrowth,
        busiestHour: busiestHour.hour,
      },
      revenueFlow,
      paymentSplit,
      divisionSplit,
      categoryBreakdown,
      orderTypeSplit,
      peakHours,
      topMenus,
      slowMenus,
      liveShifts,
      cashierPerformance,
      recentOrders,
    });
  } catch (err) {
    console.error("Analytics error:", err);
    return NextResponse.json({ error: "Gagal memuat analitik owner." }, { status: 500 });
  }
}
