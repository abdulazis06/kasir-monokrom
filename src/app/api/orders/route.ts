import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatReceiptDatePrefix } from "@/lib/format";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const paymentMethod = searchParams.get("paymentMethod");
    const search = searchParams.get("search")?.trim();
    const scope = searchParams.get("scope"); // "shift" for cashier active shift

    const where: Record<string, unknown> = {};

    if (session.role === "CASHIER" && scope === "shift") {
      const activeShift = await prisma.shift.findFirst({
        where: { userId: session.userId, status: "OPEN" },
        orderBy: { openedAt: "desc" },
      });
      if (activeShift) {
        where.shiftId = activeShift.id;
      } else {
        where.userId = session.userId;
      }
    } else if (session.role === "CASHIER") {
      where.userId = session.userId;
    }

    if (status && (status === "PAID" || status === "VOID")) {
      where.status = status;
    }
    if (paymentMethod && (paymentMethod === "CASH" || paymentMethod === "QRIS")) {
      where.paymentMethod = paymentMethod;
    }
    if (search) {
      where.OR = [
        { receiptCode: { contains: search } },
        { standNumber: { contains: search } },
      ];
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: { select: { id: true, name: true, username: true } },
        items: true,
      },
    });

    return NextResponse.json({ orders });
  } catch (err) {
    console.error("Get orders error:", err);
    return NextResponse.json({ error: "Gagal memuat daftar pesanan." }, { status: 500 });
  }
}

interface IncomingOrderItem {
  menuItemId?: unknown;
  name?: unknown;
  quantity?: unknown;
  selectedVariants?: unknown;
  notes?: unknown;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function isRetryableConflict(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return err.code === "P2002" || err.code === "P2034";
  }
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("SQLITE_BUSY") ||
    msg.includes("database is locked") ||
    msg.includes("write conflict")
  );
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    if (!isPlainObject(body)) {
      return NextResponse.json({ error: "Payload pesanan tidak valid." }, { status: 400 });
    }

    const rawStand =
      typeof body.standNumber === "string" || typeof body.standNumber === "number"
        ? String(body.standNumber).trim()
        : "";
    if (rawStand.length < 1 || rawStand.length > 24) {
      return NextResponse.json(
        { error: "Nomor Stand Pesanan harus 1–24 karakter." },
        { status: 400 }
      );
    }
    const standNumber = rawStand;

    if (body.orderType !== "DINE_IN" && body.orderType !== "TAKEAWAY") {
      return NextResponse.json(
        { error: "Tipe pesanan tidak valid (harus DINE_IN atau TAKEAWAY)." },
        { status: 400 }
      );
    }
    const orderType = body.orderType;

    if (body.paymentMethod !== "CASH" && body.paymentMethod !== "QRIS") {
      return NextResponse.json(
        { error: "Metode pembayaran tidak valid (harus CASH atau QRIS)." },
        { status: 400 }
      );
    }
    const paymentMethod = body.paymentMethod;

    const rawDiscount =
      body.discountAmount === undefined || body.discountAmount === null
        ? 0
        : Number(body.discountAmount);
    if (!Number.isFinite(rawDiscount) || !Number.isInteger(rawDiscount) || rawDiscount < 0) {
      return NextResponse.json(
        { error: "Nominal diskon harus berupa bilangan bulat >= 0." },
        { status: 400 }
      );
    }
    if (rawDiscount > 0 && session.role !== "OWNER") {
      return NextResponse.json(
        { error: "Hanya Owner yang dapat memberikan diskon." },
        { status: 403 }
      );
    }
    const discountAmount = rawDiscount;

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: "Keranjang pesanan masih kosong." },
        { status: 400 }
      );
    }
    const incomingItems: IncomingOrderItem[] = body.items;

    // Require active OPEN shift for cashiers
    const activeShift = await prisma.shift.findFirst({
      where: { userId: session.userId, status: "OPEN" },
      orderBy: { openedAt: "desc" },
    });
    if (session.role === "CASHIER" && !activeShift) {
      return NextResponse.json(
        { error: "Buka shift kasir terlebih dahulu sebelum memproses transaksi." },
        { status: 400 }
      );
    }

    // Pre-validate item shapes & IDs before querying DB
    const parsedIds: number[] = [];
    for (const item of incomingItems) {
      if (!isPlainObject(item)) {
        return NextResponse.json({ error: "Format item pesanan tidak valid." }, { status: 400 });
      }
      const menuItemId = Number(item.menuItemId);
      if (!Number.isInteger(menuItemId) || menuItemId <= 0) {
        return NextResponse.json({ error: "ID menu tidak valid." }, { status: 400 });
      }
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 999) {
        return NextResponse.json(
          { error: "Jumlah item harus bilangan bulat antara 1 dan 999." },
          { status: 400 }
        );
      }
      if (item.notes !== undefined && item.notes !== null) {
        if (typeof item.notes !== "string" || item.notes.length > 200) {
          return NextResponse.json(
            { error: "Catatan item maksimal 200 karakter." },
            { status: 400 }
          );
        }
      }
      if (item.selectedVariants !== undefined && item.selectedVariants !== null) {
        if (!isPlainObject(item.selectedVariants)) {
          return NextResponse.json(
            { error: "Format varian item tidak valid." },
            { status: 400 }
          );
        }
        for (const v of Object.values(item.selectedVariants)) {
          if (typeof v !== "string") {
            return NextResponse.json(
              { error: "Nilai varian item harus berupa teks." },
              { status: 400 }
            );
          }
        }
      }
      parsedIds.push(menuItemId);
    }

    // Fetch DB menu items to validate availability, variants, and prices server-side
    const menuIds = Array.from(new Set(parsedIds));
    const dbItems = await prisma.menuItem.findMany({
      where: { id: { in: menuIds } },
      include: { category: true, variants: true },
    });
    const dbItemMap = new Map(dbItems.map((m) => [m.id, m]));

    const validatedItems: {
      menuItemId: number;
      itemNameSnapshot: string;
      categoryTypeSnapshot: string;
      selectedVariantsJson: string | null;
      notes: string | null;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
    }[] = [];

    for (const item of incomingItems) {
      const menuItemId = Number(item.menuItemId);
      const dbMenu = dbItemMap.get(menuItemId);
      if (!dbMenu) {
        return NextResponse.json(
          { error: `Menu ID ${menuItemId} tidak ditemukan.` },
          { status: 400 }
        );
      }
      if (!dbMenu.isAvailable || dbMenu.isArchived) {
        return NextResponse.json(
          { error: `Menu "${dbMenu.name}" sedang habis atau tidak tersedia.` },
          { status: 400 }
        );
      }

      const qty = Number(item.quantity);
      const selectedVars = (item.selectedVariants ?? {}) as Record<string, string>;

      // Validate every [group, option] against dbMenu.variants
      const matchedVariants: (typeof dbMenu.variants)[number][] = [];
      for (const [group, option] of Object.entries(selectedVars)) {
        if (group === "Rasa") {
          const parts = option
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean);
          if (parts.length === 0) {
            return NextResponse.json(
              { error: `Varian Rasa untuk "${dbMenu.name}" tidak boleh kosong.` },
              { status: 400 }
            );
          }
          for (const part of parts) {
            const matched = dbMenu.variants.find(
              (v) => v.groupName === group && v.optionName === part
            );
            if (!matched) {
              return NextResponse.json(
                { error: `Varian "${group}: ${part}" tidak valid untuk menu "${dbMenu.name}".` },
                { status: 400 }
              );
            }
            matchedVariants.push(matched);
          }
        } else {
          const matched = dbMenu.variants.find(
            (v) => v.groupName === group && v.optionName === option
          );
          if (!matched) {
            return NextResponse.json(
              { error: `Varian "${group}: ${option}" tidak valid untuk menu "${dbMenu.name}".` },
              { status: 400 }
            );
          }
          matchedVariants.push(matched);
        }
      }

      // Compute server-validated unit price from basePrice + variants
      let unitPrice = dbMenu.basePrice;
      let displayName = dbMenu.name;

      // Apply price override variants first (e.g., Kue Balok 2/3/4 pcs)
      for (const matched of matchedVariants) {
        if (matched.isPriceOverride) {
          unitPrice = matched.priceDelta;
          if (dbMenu.name.toLowerCase() === "kue balok") {
            const pcsNum = matched.optionName.replace(/\D/g, "");
            if (pcsNum) displayName = `kue balok isi ${pcsNum}`;
          }
        }
      }
      // Apply additive delta variants (e.g., Extra Telor +3000)
      for (const matched of matchedVariants) {
        if (!matched.isPriceOverride && matched.priceDelta !== 0) {
          unitPrice += matched.priceDelta;
        }
      }

      // Build concise ticket notes from non-override variants + free notes
      const noteParts: string[] = [];
      for (const [group, option] of Object.entries(selectedVars)) {
        if (group === "Paket") continue;
        if (option) noteParts.push(option);
      }
      if (typeof item.notes === "string" && item.notes.trim()) {
        noteParts.push(item.notes.trim());
      }

      validatedItems.push({
        menuItemId: dbMenu.id,
        itemNameSnapshot: displayName,
        categoryTypeSnapshot: dbMenu.category.type,
        selectedVariantsJson:
          Object.keys(selectedVars).length > 0 ? JSON.stringify(selectedVars) : null,
        notes: noteParts.length > 0 ? noteParts.join(", ") : null,
        unitPrice,
        quantity: qty,
        lineTotal: unitPrice * qty,
      });
    }

    const subtotal = validatedItems.reduce((acc, i) => acc + i.lineTotal, 0);
    const totalQty = validatedItems.reduce((acc, i) => acc + i.quantity, 0);
    const safeDiscount = Math.min(subtotal, discountAmount);
    const grandTotal = subtotal - safeDiscount;

    let cashReceived = grandTotal;
    let changeAmount = 0;

    if (paymentMethod === "CASH") {
      const rawCash = Number(body.cashReceived);
      if (!Number.isFinite(rawCash) || !Number.isInteger(rawCash) || rawCash < grandTotal) {
        return NextResponse.json(
          { error: "Nominal uang Cash tidak valid atau kurang dari Grand Total." },
          { status: 400 }
        );
      }
      cashReceived = rawCash;
      changeAmount = cashReceived - grandTotal;
    }

    // Generate atomic daily sequential receipt code: DD/MM/YY/00001
    const prefix = formatReceiptDatePrefix(new Date());
    const maxAttempts = 5;
    let createdOrder = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        createdOrder = await prisma.$transaction(async (tx) => {
          const existingSeq = await tx.receiptSequence.findUnique({
            where: { datePrefix: prefix },
          });

          let nextNumber: number;
          if (existingSeq) {
            const updatedSeq = await tx.receiptSequence.update({
              where: { datePrefix: prefix },
              data: { lastNumber: { increment: 1 } },
            });
            nextNumber = updatedSeq.lastNumber;
          } else {
            const latestOrder = await tx.order.findFirst({
              where: { receiptCode: { startsWith: `${prefix}/` } },
              orderBy: { receiptCode: "desc" },
              select: { receiptCode: true },
            });
            let baseNumber = 0;
            if (latestOrder?.receiptCode) {
              const suffix = latestOrder.receiptCode.slice(prefix.length + 1);
              const parsed = parseInt(suffix, 10);
              if (Number.isFinite(parsed) && parsed > 0) {
                baseNumber = parsed;
              }
            }
            const createdSeq = await tx.receiptSequence.upsert({
              where: { datePrefix: prefix },
              update: { lastNumber: { increment: 1 } },
              create: { datePrefix: prefix, lastNumber: baseNumber + 1 },
            });
            nextNumber = createdSeq.lastNumber;
          }

          const receiptCode = `${prefix}/${String(nextNumber).padStart(5, "0")}`;

          return tx.order.create({
            data: {
              receiptCode,
              userId: session.userId,
              shiftId: activeShift?.id ?? null,
              standNumber,
              orderType,
              status: "PAID",
              paymentMethod,
              totalItems: validatedItems.length,
              totalQty,
              subtotal,
              discountAmount: safeDiscount,
              grandTotal,
              cashReceived,
              changeAmount,
              reprintCount: 0,
              items: {
                create: validatedItems,
              },
            },
            include: {
              user: { select: { id: true, name: true, username: true } },
              items: true,
            },
          });
        });
        break;
      } catch (err) {
        if (isRetryableConflict(err) && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 15 + Math.random() * 30));
          continue;
        }
        throw err;
      }
    }

    return NextResponse.json({ order: createdOrder }, { status: 201 });
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Gagal menyimpan pesanan." }, { status: 500 });
  }
}
