import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, signSessionToken } from "@/lib/auth";

const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;
const DUMMY_HASH =
  "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function pruneExpired(now: number): void {
  if (failedAttempts.size < 500) return;
  for (const [key, entry] of failedAttempts.entries()) {
    if (now >= entry.resetAt) failedAttempts.delete(key);
  }
}

function isRateLimited(key: string, now: number): boolean {
  const entry = failedAttempts.get(key);
  if (!entry) return false;
  if (now >= entry.resetAt) {
    failedAttempts.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(key: string, now: number): void {
  pruneExpired(now);
  const entry = failedAttempts.get(key);
  if (!entry || now >= entry.resetAt) {
    failedAttempts.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export async function POST(request: Request) {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Payload JSON tidak valid." },
        { status: 400 }
      );
    }

    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const now = Date.now();
    const rateKey = `${getClientIp(request)}:${username}`;
    if (isRateLimited(rateKey, now)) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login. Silakan coba lagi dalam 5 menit." },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({ where: { username } });
    const targetHash = user && user.isActive ? user.passwordHash : DUMMY_HASH;
    const valid = await bcrypt.compare(password, targetHash);

    if (!user || !user.isActive || !valid) {
      recordFailedAttempt(rateKey, now);
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    failedAttempts.delete(rateKey);

    const role = user.role === "OWNER" ? "OWNER" : "CASHIER";
    const token = await signSessionToken({
      userId: user.id,
      name: user.name,
      username: user.username,
      role,
      tokenVersion: user.tokenVersion,
    });

    const response = NextResponse.json({
      user: {
        userId: user.id,
        name: user.name,
        username: user.username,
        role,
      },
    });

    const isHttps =
      request.url.startsWith("https://") ||
      request.headers.get("x-forwarded-proto") === "https";

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && isHttps,
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Gagal memproses login." }, { status: 500 });
  }
}
