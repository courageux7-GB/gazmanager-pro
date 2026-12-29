import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { gasSaleCreateSchema } from "@/lib/validators";
import type { GasSaleType } from "@prisma/client";

export async function GET(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const shopId = Number(searchParams.get("shopId") || 0);
  const brandId = Number(searchParams.get("brandId") || 0);
  const saleType = searchParams.get("saleType");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const where: {
    shopId?: number;
    brandId?: number;
    saleType?: GasSaleType;
    createdAt?: { gte?: Date; lte?: Date };
  } = {};

  if (shopId > 0) where.shopId = shopId;
  if (brandId > 0) where.brandId = brandId;
  if (saleType === "RECHARGE" || saleType === "NEW_BOTTLE") where.saleType = saleType;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(`${from}T00:00:00`);
    if (to) where.createdAt.lte = new Date(`${to}T23:59:59`);
  }

  const sales = await prisma.gasSale.findMany({
    where,
    include: {
      shop: { select: { id: true, name: true } },
      brand: { select: { id: true, name: true } },
      format: { select: { id: true, label: true } },
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  const isAdmin = auth.user.role === "SUPER_ADMIN";

  return NextResponse.json({
    sales: sales.map((s) => ({
      ...s,
      unitPrice: Number(s.unitPrice),
      totalPrice: Number(s.totalPrice),
      profit: isAdmin ? Number(s.profit) : null,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const parsed = gasSaleCreateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const { shopId, brandId, formatId, saleType, quantity, customerName } = parsed.data;

  try {
    const sale = await prisma.$transaction(async (tx) => {
      const [stock, grid, shop, brand, format] = await Promise.all([
        tx.gasStock.findUnique({
          where: { shopId_brandId_formatId: { shopId, brandId, formatId } },
        }),
        tx.priceGrid.findUnique({
          where: { brandId_formatId: { brandId, formatId } },
        }),
        tx.shop.findUnique({ where: { id: shopId }, select: { name: true } }),
        tx.brand.findUnique({ where: { id: brandId }, select: { name: true } }),
        tx.bottleFormat.findUnique({ where: { id: formatId }, select: { label: true } }),
      ]);

      if (!shop || !brand || !format) throw new Error("REF_NOT_FOUND");
      if (!stock || stock.fullQuantity < quantity) {
        throw new Error(`INSUFFICIENT_STOCK:${stock?.fullQuantity ?? 0}`);
      }

      const unitPrice =
        parsed.data.unitPrice ??
        (grid
          ? Number(saleType === "RECHARGE" ? grid.rechargePrice : grid.newBottlePrice)
          : 0);

      if (unitPrice <= 0) {
        throw new Error("NO_PRICE_GRID");
      }

      const unitCost = grid ? Number(grid.costPrice) : 0;
      const totalPrice = unitPrice * quantity;
      const profit = Math.max(0, totalPrice - unitCost * quantity);
      const receiptNumber = `GAZ-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

      const created = await tx.gasSale.create({
        data: {
          receiptNumber,
          shopId,
          brandId,
          formatId,
          userId: auth.user.userId,
          saleType,
          quantity,
          unitPrice,
          totalPrice,
          profit,
          customerName: customerName ?? null,
        },
        include: {
          shop: { select: { id: true, name: true } },
          brand: { select: { id: true, name: true } },
          format: { select: { id: true, label: true } },
          user: { select: { id: true, name: true } },
        },
      });

      const emptyIncrement = saleType === "RECHARGE" ? quantity : 0;
      const updatedStock = await tx.gasStock.update({
        where: { id: stock.id },
        data: {
          fullQuantity: { decrement: quantity },
          emptyQuantity: { increment: emptyIncrement },
        },
      });

      await tx.stockMovement.create({
        data: {
          shopId,
          brandId,
          formatId,
          userId: auth.user.userId,
          type: "OUT",
          fullDelta: -quantity,
          emptyDelta: emptyIncrement,
          reason: `Vente ${saleType === "RECHARGE" ? "recharge" : "nouvelle bouteille"} (${receiptNumber})`,
          referenceType: "GAS_SALE",
          referenceId: created.id,
        },
      });

      if (updatedStock.fullQuantity <= updatedStock.alertThreshold) {
        const recipients = await tx.user.findMany({
          where: { role: { in: ["SUPER_ADMIN", "MANAGER"] } },
          select: { id: true },
        });
        if (recipients.length > 0) {
          const isOut = updatedStock.fullQuantity === 0;
          await tx.notification.createMany({
            data: recipients.map((u) => ({
              userId: u.id,
              title: isOut ? "Rupture de stock" : "Alerte de stock critique",
              message: isOut
                ? `${shop.name} : ${brand.name} ${format.label} est en rupture totale (0 bouteille pleine).`
                : `${shop.name} : ${brand.name} ${format.label} n'a plus que ${updatedStock.fullQuantity} bouteille(s) pleine(s) (seuil : ${updatedStock.alertThreshold}).`,
              type: "danger",
            })),
          });
        }
      }

      return created;
    });

    return NextResponse.json(
      {
        sale: {
          ...sale,
          unitPrice: Number(sale.unitPrice),
          totalPrice: Number(sale.totalPrice),
          profit: auth.user.role === "SUPER_ADMIN" ? Number(sale.profit) : null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.startsWith("INSUFFICIENT_STOCK:")) {
        return badRequestResponse(
          `Stock de bouteilles pleines insuffisant (${error.message.split(":")[1]} disponible(s)).`
        );
      }
      if (error.message === "NO_PRICE_GRID") {
        return badRequestResponse(
          "Aucun tarif configuré pour cette marque et ce format. Configurez la grille tarifaire dans Paramètres."
        );
      }
    }
    console.error("Create gas sale error:", error);
    return NextResponse.json({ error: "Impossible d'enregistrer la vente." }, { status: 500 });
  }
}
