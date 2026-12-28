import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "gm_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export interface SessionPayload {
  userId: number;
  email: string;
  name: string;
  role: Role;
  shopId: number | null;
}

export interface AuthenticatedUser extends SessionPayload {
  shopName: string | null;
}

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "dev-only-insecure-secret-replace-with-env-jwt-secret-32chars";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    shopId: payload.shopId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.userId !== "number" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      (payload.role !== "SUPER_ADMIN" &&
        payload.role !== "MANAGER" &&
        payload.role !== "SUPERVISOR")
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      shopId: typeof payload.shopId === "number" ? payload.shopId : null,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      shopId: true,
      shop: { select: { name: true } },
    },
  });

  if (!user) return null;

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    shopId: user.shopId,
    shopName: user.shop?.name ?? null,
  };
}

export function isSuperAdmin(user: { role: Role }): boolean {
  return user.role === "SUPER_ADMIN";
}

export function isManager(user: { role: Role }): boolean {
  return user.role === "MANAGER";
}

export function isSupervisor(user: { role: Role }): boolean {
  return user.role === "SUPERVISOR";
}

export function unauthorizedResponse(message = "Authentification requise.") {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbiddenResponse(message = "Accès refusé pour votre rôle.") {
  return NextResponse.json({ error: message }, { status: 403 });
}

export function badRequestResponse(message: string, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status: 400 });
}

export async function requireAuth(): Promise<
  { user: AuthenticatedUser; response?: never } | { user?: never; response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { response: unauthorizedResponse() };
  }
  return { user };
}

export async function requireRoles(
  allowed: Role[]
): Promise<
  { user: AuthenticatedUser; response?: never } | { user?: never; response: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.response) return auth;
  if (!allowed.includes(auth.user.role)) {
    return { response: forbiddenResponse() };
  }
  return { user: auth.user };
}
