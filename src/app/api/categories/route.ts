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
        _count: {
          select: {
            items: { where: { isArchived: false } },
          },
        },
      },
    });
    return NextResponse.json({ categories });
  } catch (err) {
    console.error("Get categories error:", err);
    return NextResponse.json({ error: "Gagal memuat kategori." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    return NextResponse.json(
      { error: "Hanya Owner yang dapat menambah kategori." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const type = body?.type;

    if (!name || name.length > 60) {
      return NextResponse.json(
        { error: "Nama kategori wajib diisi (1–60 karakter)." },
        { status: 400 }
      );
    }

    if (type !== "BEVERAGE" && type !== "FOOD") {
      return NextResponse.json(
        { error: "Divisi kategori harus BEVERAGE atau FOOD." },
        { status: 400 }
      );
    }

    const baseSlug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "kategori";

    let slug = baseSlug;
    let suffix = 2;
    while (await prisma.category.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const maxSort = await prisma.category.aggregate({
      _max: { sortOrder: true },
    });
    const sortOrder = (maxSort._max.sortOrder ?? 0) + 1;

    const category = await prisma.category.create({
      data: { name, slug, type, sortOrder },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    console.error("Create category error:", err);
    return NextResponse.json({ error: "Gagal menambah kategori." }, { status: 500 });
  }
}
