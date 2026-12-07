import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const where = session.role === "OWNER" ? {} : { userId: session.userId };
    const shifts = await prisma.shift.findMany({
      where,
      orderBy: { openedAt: "desc" },
      take: 40,
      include: {
        user: { select: { id: true, name: true, username: true } },
        orders: {
          where: { status: "PAID" },
          select: { grandTotal: true, paymentMethod: true },
        },
      },
    });

    const formatted = shifts.map((s) => {
      const cashSales = s.orders
        .filter((o) => o.paymentMethod === "CASH")
        .reduce((acc, o) => acc + o.grandTotal, 0);
      const qrisSales = s.orders
        .filter((o) => o.paymentMethod === "QRIS")
        .reduce((acc, o) => acc + o.grandTotal, 0);
      const expectedCash = s.expectedCash ?? s.openingCash + cashSales;
      const variance =
        s.closingCash !== null && s.closingCash !== undefined
          ? s.closingCash - expectedCash
          : null;

      return {
        id: s.id,
        user: s.user,
        openingCash: s.openingCash,
        closingCash: s.closingCash,
        expectedCash,
        variance,
        cashSales,
        qrisSales,
        totalSales: cashSales + qrisSales,
        orderCount: s.orders.length,
        status: s.status,
        openedAt: s.openedAt,
        closedAt: s.closedAt,
      };
    });

    return NextResponse.json({ shifts: formatted });
  } catch (err) {
    console.error("Get shifts error:", err);
    return NextResponse.json({ error: "Gagal memuat data shift." }, { status: 500 });
  }
}
