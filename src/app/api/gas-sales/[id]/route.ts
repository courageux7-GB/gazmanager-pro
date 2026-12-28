import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { gasSaleUpdateSchema } from "@/lib/validators";

/**
 * Modification d'une vente de gaz : réservée au SUPER_ADMIN
 * avec réajustement automatique du stock et traçabilité dans stock_movements.
 */
export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const saleId = Number((await context.params).id);
  const parsed = gasSaleUpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const oldSale = await tx.gasSale.findUnique({ where: { id: saleId } });
      if (!oldSale) throw new Error("NOT_FOUND");

      const stock = await tx.gasStock.findUnique({
        where: {
          shopId_brandId_formatId: {
            shopId: oldSale.shopId,
            brandId: oldSale.brandId,
            formatId: oldSale.formatId,
          },
        },
      });
      if (!stock) throw new Error("STOCK_NOT_FOUND");

      // Annuler l'impact de l'ancienne vente puis appliquer la nouvelle
      const oldFullDelta = -oldSale.quantity;
      const oldEmptyDelta = oldSale.saleType === "RECHARGE" ? oldSale.quantity : 0;

      const newFullDelta = -parsed.data.quantity;
      const newEmptyDelta = parsed.data.saleType === "RECHARGE" ? parsed.data.quantity : 0;

      const netFullAdjust = newFullDelta - oldFullDelta; // ex: -5 - (-3) = -2
      const netEmptyAdjust = newEmptyDelta - oldEmptyDelta;

      if (stock.fullQuantity + netFullAdjust < 0) {
        throw new Error(`INSUFFICIENT_STOCK:${stock.fullQuantity}`);
      }

      await tx.gasStock.update({
        where: { id: stock.id },
        data: {
          fullQuantity: stock.fullQuantity + netFullAdjust,
          emptyQuantity: Math.max(0, stock.emptyQuantity + netEmptyAdjust),
        },
      });

      await tx.stockMovement.create({
        data: {
          shopId: oldSale.shopId,
          brandId: oldSale.brandId,
          formatId: oldSale.formatId,
          userId: auth.user.userId,
          type: "ADJUSTMENT",
          fullDelta: netFullAdjust,
          emptyDelta: netEmptyAdjust,
          reason: `Modification vente ${oldSale.receiptNumber} : ${parsed.data.reason}`,
          referenceType: "GAS_SALE_EDIT",
          referenceId: oldSale.id,
        },
      });

      const grid = await tx.priceGrid.findUnique({
        where: {
          brandId_formatId: { brandId: oldSale.brandId, formatId: oldSale.formatId },
        },
      });
      const totalPrice = parsed.data.unitPrice * parsed.data.quantity;
      const profit = Math.max(0, totalPrice - Number(grid?.costPrice ?? 0) * parsed.data.quantity);

      return tx.gasSale.update({
        where: { id: saleId },
        data: {
          quantity: parsed.data.quantity,
          saleType: parsed.data.saleType,
          unitPrice: parsed.data.unitPrice,
          totalPrice,
          profit,
          customerName: parsed.data.customerName ?? null,
        },
        include: {
          shop: { select: { id: true, name: true } },
          brand: { select: { id: true, name: true } },
          format: { select: { id: true, label: true } },
          user: { select: { id: true, name: true } },
        },
      });
    });

    return NextResponse.json({
      sale: {
        ...updated,
        unitPrice: Number(updated.unitPrice),
        totalPrice: Number(updated.totalPrice),
        profit: Number(updated.profit),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("INSUFFICIENT_STOCK:")) {
      return badRequestResponse("Stock insuffisant pour augmenter la quantité de cette vente.");
    }
    return NextResponse.json({ error: "Impossible de modifier la vente." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const saleId = Number((await context.params).id);

  try {
    await prisma.$transaction(async (tx) => {
      const sale = await tx.gasSale.findUnique({ where: { id: saleId } });
      if (!sale) throw new Error("NOT_FOUND");

      await tx.gasSale.delete({ where: { id: saleId } });

      const emptyDelta = sale.saleType === "RECHARGE" ? -sale.quantity : 0;

      const stock = await tx.gasStock.findUnique({
        where: {
          shopId_brandId_formatId: {
            shopId: sale.shopId,
            brandId: sale.brandId,
            formatId: sale.formatId,
          },
        },
      });

      if (stock) {
        await tx.gasStock.update({
          where: { id: stock.id },
          data: {
            fullQuantity: stock.fullQuantity + sale.quantity,
            emptyQuantity: Math.max(0, stock.emptyQuantity + emptyDelta),
          },
        });
      }

      await tx.stockMovement.create({
        data: {
          shopId: sale.shopId,
          brandId: sale.brandId,
          formatId: sale.formatId,
          userId: auth.user.userId,
          type: "ADJUSTMENT",
          fullDelta: sale.quantity,
          emptyDelta,
          reason: `Annulation vente ${sale.receiptNumber} par Super Admin`,
          referenceType: "GAS_SALE_DELETE",
          referenceId: sale.id,
        },
      });
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Impossible de supprimer la vente." }, { status: 500 });
  }
}
