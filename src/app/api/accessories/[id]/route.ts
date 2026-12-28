import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { accessorySchema } from "@/lib/validators";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  const parsed = accessorySchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const accessory = await prisma.accessory.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json({
    accessory: {
      ...accessory,
      price: Number(accessory.price),
      costPrice: Number(accessory.costPrice),
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  await prisma.accessory.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
