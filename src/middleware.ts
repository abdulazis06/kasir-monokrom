import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "monokrom_session";

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "JWT_SECRET environment variable must be set and at least 32 characters."
    );
  }
  return new TextEncoder().encode(secret);
}

async function getRole(request: NextRequest): Promise<"OWNER" | "CASHIER" | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const secret = getSecretKey();
  try {
    const { payload } = await jwtVerify(token, secret);
    if (
      (payload.role === "OWNER" || payload.role === "CASHIER") &&
      typeof payload.tokenVersion === "number"
    ) {
      return payload.role;
    }
    return null;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const role = await getRole(request);

  if (pathname === "/") {
    if (!role) return NextResponse.redirect(new URL("/login", request.url));
    if (role === "OWNER") {
      return NextResponse.redirect(new URL("/owner/dashboard", request.url));
    }
    return NextResponse.redirect(new URL("/pos", request.url));
  }

  if (pathname.startsWith("/login")) {
    if (role === "OWNER") {
      return NextResponse.redirect(new URL("/owner/dashboard", request.url));
    }
    if (role === "CASHIER") {
      return NextResponse.redirect(new URL("/pos", request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/pos")) {
    if (!role) return NextResponse.redirect(new URL("/login", request.url));
    return NextResponse.next();
  }

  if (pathname.startsWith("/owner")) {
    if (!role) return NextResponse.redirect(new URL("/login", request.url));
    if (role !== "OWNER") {
      return NextResponse.redirect(new URL("/pos", request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/login", "/pos/:path*", "/owner/:path*"],
};
