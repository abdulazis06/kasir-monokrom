import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ error: "ID order tidak valid." }, { status: 400 });
  }

  try {
    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (!existing) {
      return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
    }
    if (session.role !== "OWNER" && existing.userId !== session.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (existing.status === "VOID") {
      return NextResponse.json(
        { error: "Transaksi VOID tidak dapat dicetak ulang." },
        { status: 400 }
      );
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: { reprintCount: { increment: 1 } },
      include: {
        user: { select: { id: true, name: true, username: true } },
        items: true,
      },
    });

    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("Reprint order error:", err);
    return NextResponse.json(
      { error: "Gagal mencatat cetak ulang." },
      { status: 500 }
    );
  }
}
