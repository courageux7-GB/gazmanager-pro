import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE_NAME = "gm_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "dev-only-insecure-secret-replace-with-env-jwt-secret-32chars";
  return new TextEncoder().encode(secret);
}

const PUBLIC_PATHS = ["/login", "/api/auth/login", "/api/auth/logout", "/api/health"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/_next") || pathname.startsWith("/favicon") || pathname.includes(".")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  let isAuthenticated = false;
  let role: string | null = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, getJwtSecret());
      if (typeof payload.userId === "number") {
        isAuthenticated = true;
        role = typeof payload.role === "string" ? payload.role : null;
      }
    } catch {
      isAuthenticated = false;
    }
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL(isAuthenticated ? "/dashboard" : "/login", request.url));
  }

  if (pathname === "/login" && isAuthenticated) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/") && !isAuthenticated) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  if (!isAuthenticated) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Restrictions par rôle sur les pages
  const superAdminOnly = ["/settings", "/users"];
  if (superAdminOnly.some((p) => pathname.startsWith(p)) && role !== "SUPER_ADMIN") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const commercialPages = ["/sales", "/accessories", "/purchases", "/expenses"];
  if (commercialPages.some((p) => pathname.startsWith(p)) && role === "SUPERVISOR") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (pathname.startsWith("/audits") && role === "MANAGER") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
