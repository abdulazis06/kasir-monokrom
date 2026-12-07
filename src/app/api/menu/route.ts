import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const categories = await prisma.category.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        items: {
          where: { isArchived: false },
          orderBy: { id: "asc" },
          include: {
            variants: { orderBy: { id: "asc" } },
          },
        },
      },
    });

    return NextResponse.json({ categories });
  } catch (err) {
    console.error("Get menu error:", err);
    return NextResponse.json({ error: "Gagal memuat katalog menu." }, { status: 500 });
  }
}

interface IncomingVariant {
  groupName: string;
  optionName: string;
  priceDelta: number;
  isPriceOverride: boolean;
}

function parseVariants(rawVariants: unknown): {
  variants?: IncomingVariant[];
  error?: string;
} {
  if (!Array.isArray(rawVariants)) {
    return { error: "Format varian harus berupa daftar." };
  }
  const validated: IncomingVariant[] = [];
  for (const v of rawVariants) {
    if (typeof v !== "object" || v === null) {
      return { error: "Format item varian tidak valid." };
    }
    const rec = v as Record<string, unknown>;
    const groupName = typeof rec.groupName === "string" ? rec.groupName.trim() : "";
    const optionName = typeof rec.optionName === "string" ? rec.optionName.trim() : "";
    const rawDelta =
      rec.priceDelta === undefined || rec.priceDelta === null ? 0 : Number(rec.priceDelta);
    const isPriceOverride = Boolean(rec.isPriceOverride);

    if (!groupName || !optionName) {
      return { error: "Nama grup dan opsi varian wajib diisi." };
    }
    if (!Number.isFinite(rawDelta)) {
      return { error: `Nominal harga varian "${optionName}" tidak valid.` };
    }
    const priceDelta = Math.round(rawDelta);
    if (isPriceOverride && priceDelta <= 0) {
      return { error: `Harga override varian "${optionName}" harus lebih dari 0.` };
    }
    validated.push({ groupName, optionName, priceDelta, isPriceOverride });
  }
  return { variants: validated };
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat menambah menu." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const categoryId = Number(body.categoryId);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const description = body.description ? String(body.description).trim() : null;
    const rawBasePrice = Number(body.basePrice);

    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return NextResponse.json({ error: "Kategori tidak valid." }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ error: "Nama menu wajib diisi." }, { status: 400 });
    }
    if (!Number.isFinite(rawBasePrice) || Math.round(rawBasePrice) <= 0) {
      return NextResponse.json(
        { error: "Harga dasar menu harus berupa angka > 0." },
        { status: 400 }
      );
    }
    const basePrice = Math.round(rawBasePrice);

    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      return NextResponse.json({ error: "Kategori tidak ditemukan." }, { status: 400 });
    }

    let variants: IncomingVariant[] = [];
    if (body.variants !== undefined) {
      const parsed = parseVariants(body.variants);
      if (parsed.error) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      variants = parsed.variants ?? [];
    }

    const item = await prisma.menuItem.create({
      data: {
        categoryId,
        name,
        description,
        basePrice,
        hasVariants: variants.length > 0,
        isAvailable: true,
        variants: {
          create: variants,
        },
      },
      include: { variants: { orderBy: { id: "asc" } }, category: true },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    console.error("Create menu error:", err);
    return NextResponse.json({ error: "Gagal menambah menu." }, { status: 500 });
  }
}
