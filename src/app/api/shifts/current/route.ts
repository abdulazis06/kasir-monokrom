import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const activeShift = await prisma.shift.findFirst({
      where: { userId: session.userId, status: "OPEN" },
      orderBy: { openedAt: "desc" },
      include: {
        orders: {
          where: { status: "PAID" },
          select: { grandTotal: true, paymentMethod: true },
        },
      },
    });

    if (!activeShift) {
      return NextResponse.json({ shift: null });
    }

    const cashSales = activeShift.orders
      .filter((o) => o.paymentMethod === "CASH")
      .reduce((acc, o) => acc + o.grandTotal, 0);
    const qrisSales = activeShift.orders
      .filter((o) => o.paymentMethod === "QRIS")
      .reduce((acc, o) => acc + o.grandTotal, 0);

    return NextResponse.json({
      shift: {
        id: activeShift.id,
        userId: activeShift.userId,
        openingCash: activeShift.openingCash,
        status: activeShift.status,
        openedAt: activeShift.openedAt,
        orderCount: activeShift.orders.length,
        cashSales,
        qrisSales,
        totalSales: cashSales + qrisSales,
        expectedCash: activeShift.openingCash + cashSales,
      },
    });
  } catch (err) {
    console.error("Get current shift error:", err);
    return NextResponse.json({ error: "Gagal memuat shift aktif." }, { status: 500 });
  }
}
