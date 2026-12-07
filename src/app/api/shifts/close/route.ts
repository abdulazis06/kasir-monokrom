import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const rawClosing =
      body?.closingCash === undefined || body?.closingCash === null
        ? NaN
        : Number(body.closingCash);

    if (!Number.isFinite(rawClosing) || !Number.isInteger(rawClosing) || rawClosing < 0) {
      return NextResponse.json(
        { error: "Nominal kas fisik akhir harus berupa bilangan bulat >= 0." },
        { status: 400 }
      );
    }
    const closingCash = rawClosing;

    const result = await prisma.$transaction(async (tx) => {
      const activeShift = await tx.shift.findFirst({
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
        return null;
      }

      const cashSales = activeShift.orders
        .filter((o) => o.paymentMethod === "CASH")
        .reduce((acc, o) => acc + o.grandTotal, 0);
      const expectedCash = activeShift.openingCash + cashSales;

      const updated = await tx.shift.update({
        where: { id: activeShift.id },
        data: {
          closingCash,
          expectedCash,
          status: "CLOSED",
          closedAt: new Date(),
        },
      });

      return {
        shift: updated,
        variance: closingCash - expectedCash,
      };
    });

    if (!result) {
      return NextResponse.json({ error: "Tidak ada shift aktif." }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Close shift error:", err);
    return NextResponse.json({ error: "Gagal menutup shift kasir." }, { status: 500 });
  }
}
