import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { userUpdateSchema } from "@/lib/validators";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  const parsed = userUpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const email = parsed.data.email.toLowerCase();
  const duplicate = await prisma.user.findFirst({ where: { email, NOT: { id } } });
  if (duplicate) return badRequestResponse("Cette adresse email est déjà utilisée.");

  const data: {
    name: string;
    email: string;
    role: "SUPER_ADMIN" | "MANAGER" | "SUPERVISOR";
    shopId: number | null;
    password?: string;
  } = {
    name: parsed.data.name,
    email,
    role: parsed.data.role,
    shopId: parsed.data.role === "MANAGER" ? parsed.data.shopId ?? null : null,
  };

  if (parsed.data.password && parsed.data.password.length >= 6) {
    data.password = await bcrypt.hash(parsed.data.password, 10);
  }

  const user = await prisma.user.update({
    where: { id },
    data,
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

  return NextResponse.json({ user });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  if (id === auth.user.userId) {
    return badRequestResponse("Vous ne pouvez pas supprimer votre propre compte.");
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
