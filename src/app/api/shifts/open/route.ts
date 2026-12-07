import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const openLocks = new Map<number, Promise<unknown>>();

async function withUserLock<T>(userId: number, fn: () => Promise<T>): Promise<T> {
  const prev = openLocks.get(userId) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.catch(() => undefined).then(() => current);
  openLocks.set(userId, chained);

  await prev.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
    if (openLocks.get(userId) === chained) {
      openLocks.delete(userId);
    }
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const rawOpening =
      body?.openingCash === undefined || body?.openingCash === null
        ? 0
        : Number(body.openingCash);

    if (!Number.isFinite(rawOpening) || !Number.isInteger(rawOpening) || rawOpening < 0) {
      return NextResponse.json(
        { error: "Nominal modal awal harus berupa bilangan bulat >= 0." },
        { status: 400 }
      );
    }

    const result = await withUserLock(session.userId, () =>
      prisma.$transaction(async (tx) => {
        const existing = await tx.shift.findFirst({
          where: { userId: session.userId, status: "OPEN" },
          orderBy: { openedAt: "desc" },
        });
        if (existing) {
          return { shift: existing, created: false };
        }

        const shift = await tx.shift.create({
          data: {
            userId: session.userId,
            openingCash: rawOpening,
            status: "OPEN",
          },
        });
        return { shift, created: true };
      })
    );

    return NextResponse.json(
      { shift: result.shift },
      { status: result.created ? 201 : 200 }
    );
  } catch (err) {
    console.error("Open shift error:", err);
    return NextResponse.json({ error: "Gagal membuka shift kasir." }, { status: 500 });
  }
}
