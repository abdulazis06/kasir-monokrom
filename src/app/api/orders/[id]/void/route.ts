import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    return NextResponse.json(
      { error: "Hanya Owner yang dapat membatalkan (Void) transaksi." },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ error: "ID transaksi tidak valid." }, { status: 400 });
    }

    const body = await request.json();
    const voidReason = typeof body?.voidReason === "string" ? body.voidReason.trim() : "";

    if (!voidReason) {
      return NextResponse.json(
        { error: "Alasan pembatalan (Void) wajib diisi." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        select: { id: true, status: true, paymentMethod: true, shiftId: true },
      });

      if (!existing) {
        return { errorStatus: 404 as const, errorMessage: "Transaksi tidak ditemukan." };
      }

      if (existing.status === "VOID") {
        return {
          errorStatus: 400 as const,
          errorMessage: "Transaksi ini sudah dibatalkan (Void) sebelumnya.",
        };
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: "VOID", voidReason },
        include: {
          user: { select: { id: true, name: true, username: true } },
          items: true,
        },
      });

      if (existing.paymentMethod === "CASH" && existing.shiftId) {
        const shift = await tx.shift.findUnique({
          where: { id: existing.shiftId },
          select: { id: true, status: true, openingCash: true },
        });

        if (shift && shift.status === "CLOSED") {
          const agg = await tx.order.aggregate({
            where: {
              shiftId: shift.id,
              status: "PAID",
              paymentMethod: "CASH",
            },
            _sum: { grandTotal: true },
          });
          const remainingCashSales = agg._sum.grandTotal ?? 0;
          await tx.shift.update({
            where: { id: shift.id },
            data: { expectedCash: shift.openingCash + remainingCashSales },
          });
        }
      }

      return { order: updated };
    });

    if ("errorStatus" in result) {
      return NextResponse.json({ error: result.errorMessage }, { status: result.errorStatus });
    }

    return NextResponse.json({ order: result.order });
  } catch (err) {
    console.error("Void order error:", err);
    return NextResponse.json({ error: "Gagal membatalkan transaksi." }, { status: 500 });
  }
}
