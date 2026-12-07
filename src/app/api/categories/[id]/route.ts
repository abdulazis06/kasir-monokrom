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
      { error: "Hanya Owner yang dapat mengubah kategori." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const categoryId = Number(id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return NextResponse.json({ error: "ID kategori tidak valid." }, { status: 400 });
  }

  try {
    const existing = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!existing) {
      return NextResponse.json({ error: "Kategori tidak ditemukan." }, { status: 404 });
    }

    const body = await request.json();
    const data: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name || name.length > 60) {
        return NextResponse.json(
          { error: "Nama kategori wajib diisi (1–60 karakter)." },
          { status: 400 }
        );
      }
      data.name = name;
    }

    if (body.type !== undefined) {
      if (body.type !== "BEVERAGE" && body.type !== "FOOD") {
        return NextResponse.json(
          { error: "Divisi kategori harus BEVERAGE atau FOOD." },
          { status: 400 }
        );
      }
      data.type = body.type;
    }

    if (body.sortOrder !== undefined) {
      const sortOrder = Number(body.sortOrder);
      if (!Number.isInteger(sortOrder) || sortOrder < 0) {
        return NextResponse.json(
          { error: "Urutan kategori tidak valid." },
          { status: 400 }
        );
      }
      data.sortOrder = sortOrder;
    }

    const category = await prisma.category.update({
      where: { id: categoryId },
      data,
    });

    return NextResponse.json({ category });
  } catch (err) {
    console.error("Update category error:", err);
    return NextResponse.json({ error: "Gagal memperbarui kategori." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    return NextResponse.json(
      { error: "Hanya Owner yang dapat menghapus kategori." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const categoryId = Number(id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return NextResponse.json({ error: "ID kategori tidak valid." }, { status: 400 });
  }

  try {
    const existing = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!existing) {
      return NextResponse.json({ error: "Kategori tidak ditemukan." }, { status: 404 });
    }

    const activeCount = await prisma.menuItem.count({
      where: { categoryId, isArchived: false },
    });
    if (activeCount > 0) {
      return NextResponse.json(
        {
          error: `Kategori "${existing.name}" masih memiliki ${activeCount} menu aktif. Pindahkan atau hapus menu terlebih dahulu.`,
        },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.menuItem.deleteMany({
        where: { categoryId, isArchived: true },
      });
      await tx.category.delete({ where: { id: categoryId } });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete category error:", err);
    return NextResponse.json({ error: "Gagal menghapus kategori." }, { status: 500 });
  }
}
