import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { formatSchema } from "@/lib/validators";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  const parsed = formatSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }
  const format = await prisma.bottleFormat.update({ where: { id }, data: parsed.data });
  return NextResponse.json({ format: { ...format, weightKg: Number(format.weightKg) } });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  await prisma.bottleFormat.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
