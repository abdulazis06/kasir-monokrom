import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return NextResponse.json({ error: "ID user tidak valid." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isActive: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "User tidak ditemukan." }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    let shouldRevokeTokens = false;

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return NextResponse.json(
          { error: "Status isActive tidak valid." },
          { status: 400 }
        );
      }
      if (userId === session.userId && !body.isActive) {
        return NextResponse.json(
          { error: "Tidak dapat menonaktifkan akun sendiri." },
          { status: 400 }
        );
      }
      if (!body.isActive && existing.role === "OWNER" && existing.isActive) {
        const activeOwners = await prisma.user.count({
          where: { role: "OWNER", isActive: true },
        });
        if (activeOwners <= 1) {
          return NextResponse.json(
            { error: "Tidak dapat menonaktifkan OWNER aktif terakhir." },
            { status: 400 }
          );
        }
      }
      data.isActive = body.isActive;
      if (body.isActive === false) {
        shouldRevokeTokens = true;
      }
    }

    if (body.password !== undefined) {
      if (
        typeof body.password !== "string" ||
        body.password.length < 6 ||
        body.password.length > 72
      ) {
        return NextResponse.json(
          { error: "Password harus 6-72 karakter." },
          { status: 400 }
        );
      }
      data.passwordHash = await bcrypt.hash(body.password, 10);
      shouldRevokeTokens = true;
    }

    if (body.role !== undefined) {
      if (body.role !== "OWNER" && body.role !== "CASHIER") {
        return NextResponse.json({ error: "Role tidak valid." }, { status: 400 });
      }
      if (
        existing.role === "OWNER" &&
        body.role !== "OWNER" &&
        existing.isActive
      ) {
        const activeOwners = await prisma.user.count({
          where: { role: "OWNER", isActive: true },
        });
        if (activeOwners <= 1) {
          return NextResponse.json(
            { error: "Tidak dapat mengubah role OWNER aktif terakhir." },
            { status: 400 }
          );
        }
      }
      data.role = body.role;
      shouldRevokeTokens = true;
    }

    if (body.name !== undefined) {
      if (typeof body.name !== "string" || !body.name.trim()) {
        return NextResponse.json(
          { error: "Nama tidak boleh kosong." },
          { status: 400 }
        );
      }
      data.name = body.name.trim();
    }

    if (shouldRevokeTokens) {
      data.tokenVersion = { increment: 1 };
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Update user error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui user." },
      { status: 500 }
    );
  }
}
