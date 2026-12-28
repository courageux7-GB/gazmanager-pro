import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (auth.response) return auth.response;

  const [shops, brands, formats, priceGrids, suppliers, gasStocks, accessories] =
    await Promise.all([
      prisma.shop.findMany({
        include: {
          manager: { select: { id: true, name: true } },
          _count: { select: { gasStocks: true, gasSales: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.brand.findMany({ orderBy: { name: "asc" } }),
      prisma.bottleFormat.findMany({ orderBy: { weightKg: "asc" } }),
      prisma.priceGrid.findMany({
        include: {
          brand: { select: { id: true, name: true } },
          format: { select: { id: true, label: true } },
        },
        orderBy: [{ brand: { name: "asc" } }, { format: { weightKg: "asc" } }],
      }),
      prisma.supplier.findMany({
        include: { _count: { select: { purchases: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.gasStock.findMany({
        select: { fullQuantity: true, alertThreshold: true },
      }),
      prisma.accessory.findMany({
        where: { isActive: true },
        select: { stockQuantity: true, alertThreshold: true },
      }),
    ]);

  const lowStockCount =
    gasStocks.filter((s) => s.fullQuantity <= s.alertThreshold).length +
    accessories.filter((a) => a.stockQuantity <= a.alertThreshold).length;

  return NextResponse.json({
    shops,
    brands,
    formats: formats.map((f) => ({ ...f, weightKg: Number(f.weightKg) })),
    priceGrids: priceGrids.map((g) => ({
      ...g,
      rechargePrice: Number(g.rechargePrice),
      newBottlePrice: Number(g.newBottlePrice),
      costPrice: Number(g.costPrice),
    })),
    suppliers,
    lowStockCount,
  });
}
