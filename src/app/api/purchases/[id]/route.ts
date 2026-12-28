import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { purchaseUpdateSchema } from "@/lib/validators";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  const parsed = purchaseUpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.purchase.findUnique({
      where: { id },
      include: { supplier: { select: { name: true } } },
    });
    if (!existing) throw new Error("NOT_FOUND");

    if (existing.status !== "RECEIVED" && parsed.data.status === "RECEIVED") {
      await tx.gasStock.upsert({
        where: {
          shopId_brandId_formatId: {
            shopId: existing.shopId,
            brandId: existing.brandId,
            formatId: existing.formatId,
          },
        },
        update: { fullQuantity: { increment: existing.quantity } },
        create: {
          shopId: existing.shopId,
          brandId: existing.brandId,
          formatId: existing.formatId,
          fullQuantity: existing.quantity,
          emptyQuantity: 0,
        },
      });

      await tx.stockMovement.create({
        data: {
          shopId: existing.shopId,
          brandId: existing.brandId,
          formatId: existing.formatId,
          userId: auth.user.userId,
          type: "IN",
          fullDelta: existing.quantity,
          emptyDelta: 0,
          reason: `Réception commande fournisseur (${existing.supplier.name})`,
          referenceType: "PURCHASE",
          referenceId: existing.id,
        },
      });
    }

    return tx.purchase.update({
      where: { id },
      data: { status: parsed.data.status },
      include: {
        supplier: { select: { id: true, name: true } },
        shop: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        format: { select: { id: true, label: true } },
        user: { select: { id: true, name: true } },
      },
    });
  });

  return NextResponse.json({
    purchase: {
      ...updated,
      unitCost: Number(updated.unitCost),
      totalCost: Number(updated.totalCost),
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
  await prisma.purchase.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
