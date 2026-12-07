import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat mengubah menu." }, { status: 403 });
  }

  const { id } = await context.params;
  const menuId = Number(id);
  if (!Number.isInteger(menuId) || menuId <= 0) {
    return NextResponse.json({ error: "ID menu tidak valid." }, { status: 400 });
  }

  try {
    const existing = await prisma.menuItem.findUnique({ where: { id: menuId } });
    if (!existing) {
      return NextResponse.json({ error: "Menu tidak ditemukan." }, { status: 404 });
    }

    const body = await request.json();
    const data: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const trimmed = typeof body.name === "string" ? body.name.trim() : "";
      if (!trimmed) {
        return NextResponse.json({ error: "Nama menu tidak boleh kosong." }, { status: 400 });
      }
      data.name = trimmed;
    }

    if (body.description !== undefined) {
      data.description = body.description ? String(body.description).trim() : null;
    }

    if (body.basePrice !== undefined) {
      const rawPrice = Number(body.basePrice);
      if (!Number.isFinite(rawPrice) || Math.round(rawPrice) <= 0) {
        return NextResponse.json(
          { error: "Harga dasar menu harus berupa angka > 0." },
          { status: 400 }
        );
      }
      data.basePrice = Math.round(rawPrice);
    }

    if (body.categoryId !== undefined) {
      const categoryId = Number(body.categoryId);
      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        return NextResponse.json({ error: "Kategori tidak valid." }, { status: 400 });
      }
      const cat = await prisma.category.findUnique({ where: { id: categoryId } });
      if (!cat) {
        return NextResponse.json({ error: "Kategori tidak ditemukan." }, { status: 400 });
      }
      data.categoryId = categoryId;
    }

    if (body.isAvailable !== undefined) {
      if (typeof body.isAvailable !== "boolean") {
        return NextResponse.json({ error: "Status ketersediaan tidak valid." }, { status: 400 });
      }
      data.isAvailable = body.isAvailable;
    }

    if (body.variants !== undefined) {
      const parsed = parseVariants(body.variants);
      if (parsed.error) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      const nextVariants = parsed.variants ?? [];
      data.hasVariants = nextVariants.length > 0;

      const updated = await prisma.$transaction(async (tx) => {
        await tx.menuVariant.deleteMany({ where: { menuItemId: menuId } });
        if (nextVariants.length > 0) {
          await tx.menuVariant.createMany({
            data: nextVariants.map((v) => ({
              menuItemId: menuId,
              groupName: v.groupName,
              optionName: v.optionName,
              priceDelta: v.priceDelta,
              isPriceOverride: v.isPriceOverride,
            })),
          });
        }
        return tx.menuItem.update({
          where: { id: menuId },
          data,
          include: { variants: { orderBy: { id: "asc" } }, category: true },
        });
      });

      return NextResponse.json({ item: updated });
    }

    const updated = await prisma.menuItem.update({
      where: { id: menuId },
      data,
      include: { variants: { orderBy: { id: "asc" } }, category: true },
    });

    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("Update menu error:", err);
    return NextResponse.json({ error: "Gagal memperbarui menu." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat menghapus menu." }, { status: 403 });
  }

  const { id } = await context.params;
  const menuId = Number(id);
  if (!Number.isInteger(menuId) || menuId <= 0) {
    return NextResponse.json({ error: "ID menu tidak valid." }, { status: 400 });
  }

  try {
    const existing = await prisma.menuItem.findUnique({ where: { id: menuId } });
    if (!existing) {
      return NextResponse.json({ error: "Menu tidak ditemukan." }, { status: 404 });
    }

    await prisma.menuItem.update({
      where: { id: menuId },
      data: { isArchived: true, isAvailable: false },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Archive menu error:", err);
    return NextResponse.json({ error: "Gagal menghapus menu." }, { status: 500 });
  }
}
