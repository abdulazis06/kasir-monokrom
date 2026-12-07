import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatReceiptDateTime, getWibStartOfDay } from "@/lib/format";

function csvCell(value: unknown): string {
  let str = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const range = searchParams.get("range") || "all";

  let startDate: Date | undefined;
  if (range === "today") {
    startDate = getWibStartOfDay(0);
  } else if (range === "7d") {
    startDate = getWibStartOfDay(6);
  } else if (range === "30d") {
    startDate = getWibStartOfDay(29);
  }

  const orders = await prisma.order.findMany({
    where: startDate ? { createdAt: { gte: startDate } } : undefined,
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true } },
      items: true,
    },
  });

  const headers = [
    "Kode Struk",
    "Tanggal & Waktu",
    "Kasir",
    "Nomor Stand",
    "Tipe Pesanan",
    "Status",
    "Metode Bayar",
    "Jumlah Item",
    "Jumlah Qty",
    "Subtotal",
    "Diskon",
    "Grand Total",
    "Uang Diterima",
    "Kembalian",
    "Alasan Void",
    "Detail Item",
  ];

  const rows = orders.map((o) => {
    const itemDesc = o.items
      .map((i) => `${i.quantity}x ${i.itemNameSnapshot}${i.notes ? ` (${i.notes})` : ""}`)
      .join("; ");
    return [
      o.receiptCode,
      formatReceiptDateTime(o.createdAt),
      o.user.name,
      o.standNumber,
      o.orderType,
      o.status,
      o.paymentMethod,
      o.totalItems,
      o.totalQty,
      o.subtotal,
      o.discountAmount,
      o.grandTotal,
      o.cashReceived,
      o.changeAmount,
      o.voidReason ?? "",
      itemDesc,
    ]
      .map(csvCell)
      .join(",");
  });

  const csv = [headers.map(csvCell).join(","), ...rows].join("\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="monokrom-laporan-penjualan.csv"`,
    },
  });
}
