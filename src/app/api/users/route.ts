import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { userCreateSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      shopId: true,
      shop: { select: { id: true, name: true } },
      createdAt: true,
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const parsed = userCreateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const email = parsed.data.email.toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return badRequestResponse("Cette adresse email est déjà utilisée.");

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email,
      password: passwordHash,
      role: parsed.data.role,
      shopId: parsed.data.role === "MANAGER" ? parsed.data.shopId ?? null : null,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      shopId: true,
      shop: { select: { id: true, name: true } },
      createdAt: true,
    },
  });

  return NextResponse.json({ user }, { status: 201 });
}
