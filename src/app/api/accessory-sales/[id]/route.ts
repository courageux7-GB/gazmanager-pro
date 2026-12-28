import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  await prisma.$transaction(async (tx) => {
    const sale = await tx.accessorySale.findUnique({ where: { id } });
    if (!sale) return;
    await tx.accessorySale.delete({ where: { id } });
    await tx.accessory.update({
      where: { id: sale.accessoryId },
      data: { stockQuantity: { increment: sale.quantity } },
    });
  });

  return NextResponse.json({ success: true });
}
