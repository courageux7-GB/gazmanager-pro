import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { gasStockAdjustSchema } from "@/lib/validators";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const stockId = Number((await context.params).id);
  if (!Number.isInteger(stockId) || stockId <= 0) {
    return badRequestResponse("Identifiant de stock invalide.");
  }

  const parsed = gasStockAdjustSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const { fullQuantity, emptyQuantity, alertThreshold, reason } = parsed.data;

  try {
    const stock = await prisma.$transaction(async (tx) => {
      const existing = await tx.gasStock.findUnique({ where: { id: stockId } });
      if (!existing) throw new Error("NOT_FOUND");

      const fullDelta = fullQuantity - existing.fullQuantity;
      const emptyDelta = emptyQuantity - existing.emptyQuantity;

      const updated = await tx.gasStock.update({
        where: { id: stockId },
        data: { fullQuantity, emptyQuantity, alertThreshold },
        include: {
          shop: { select: { id: true, name: true } },
          brand: { select: { id: true, name: true } },
          format: { select: { id: true, label: true } },
        },
      });

      await tx.stockMovement.create({
        data: {
          shopId: existing.shopId,
          brandId: existing.brandId,
          formatId: existing.formatId,
          userId: auth.user.userId,
          type: "ADJUSTMENT",
          fullDelta,
          emptyDelta,
          reason,
          referenceType: "MANUAL_ADJUST",
          referenceId: updated.id,
        },
      });

      return updated;
    });

    return NextResponse.json({ stock });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Stock introuvable." }, { status: 404 });
    }
    return NextResponse.json({ error: "Impossible d'ajuster le stock." }, { status: 500 });
  }
}
