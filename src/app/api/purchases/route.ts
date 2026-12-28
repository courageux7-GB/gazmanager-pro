import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { purchaseCreateSchema } from "@/lib/validators";
import type { PurchaseStatus } from "@prisma/client";

export async function GET(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const shopId = Number(searchParams.get("shopId") || 0);

  const where: { status?: PurchaseStatus; shopId?: number } = {};
  if (status === "ORDERED" || status === "RECEIVED" || status === "CANCELLED") {
    where.status = status;
  }
  if (shopId > 0) where.shopId = shopId;

  const purchases = await prisma.purchase.findMany({
    where,
    include: {
      supplier: { select: { id: true, name: true } },
      shop: { select: { id: true, name: true } },
      brand: { select: { id: true, name: true } },
      format: { select: { id: true, label: true } },
      user: { select: { id: true, name: true } },
    },
    orderBy: [{ deliveryDate: "desc" }, { createdAt: "desc" }],
    take: 500,
  });

  return NextResponse.json({
    purchases: purchases.map((p) => ({
      ...p,
      unitCost: Number(p.unitCost),
      totalCost: Number(p.totalCost),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const parsed = purchaseCreateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const { supplierId, shopId, brandId, formatId, quantity, unitCost, status, deliveryDate } =
    parsed.data;

  const purchase = await prisma.$transaction(async (tx) => {
    const created = await tx.purchase.create({
      data: {
        supplierId,
        shopId,
        brandId,
        formatId,
        userId: auth.user.userId,
        quantity,
        unitCost,
        totalCost: unitCost * quantity,
        status,
        deliveryDate: new Date(deliveryDate),
      },
      include: {
        supplier: { select: { id: true, name: true } },
        shop: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        format: { select: { id: true, label: true } },
        user: { select: { id: true, name: true } },
      },
    });

    if (status === "RECEIVED") {
      await tx.gasStock.upsert({
        where: { shopId_brandId_formatId: { shopId, brandId, formatId } },
        update: { fullQuantity: { increment: quantity } },
        create: { shopId, brandId, formatId, fullQuantity: quantity, emptyQuantity: 0 },
      });

      await tx.stockMovement.create({
        data: {
          shopId,
          brandId,
          formatId,
          userId: auth.user.userId,
          type: "IN",
          fullDelta: quantity,
          emptyDelta: 0,
          reason: `Approvisionnement fournisseur (${created.supplier.name})`,
          referenceType: "PURCHASE",
          referenceId: created.id,
        },
      });
    }

    return created;
  });

  return NextResponse.json(
    {
      purchase: {
        ...purchase,
        unitCost: Number(purchase.unitCost),
        totalCost: Number(purchase.totalCost),
      },
    },
    { status: 201 }
  );
}
