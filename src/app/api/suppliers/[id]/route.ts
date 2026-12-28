import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { supplierSchema } from "@/lib/validators";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  const parsed = supplierSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }
  const supplier = await prisma.supplier.update({ where: { id }, data: parsed.data });
  return NextResponse.json({ supplier });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  await prisma.supplier.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
