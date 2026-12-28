import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRoles, badRequestResponse } from "@/lib/auth";
import { gasStockUpsertSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const shopId = Number(searchParams.get("shopId") || 0);

  const stocks = await prisma.gasStock.findMany({
    where: shopId > 0 ? { shopId } : {},
    include: {
      shop: { select: { id: true, name: true } },
      brand: { select: { id: true, name: true } },
      format: { select: { id: true, label: true } },
    },
    orderBy: [{ shop: { name: "asc" } }, { brand: { name: "asc" } }],
  });

  return NextResponse.json({ stocks });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const parsed = gasStockUpsertSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const { shopId, brandId, formatId, fullQuantity, emptyQuantity, alertThreshold, reason } =
    parsed.data;

  const stock = await prisma.$transaction(async (tx) => {
    const existing = await tx.gasStock.findUnique({
      where: { shopId_brandId_formatId: { shopId, brandId, formatId } },
    });

    const fullDelta = fullQuantity - (existing?.fullQuantity ?? 0);
    const emptyDelta = emptyQuantity - (existing?.emptyQuantity ?? 0);

    const saved = await tx.gasStock.upsert({
      where: { shopId_brandId_formatId: { shopId, brandId, formatId } },
      update: { fullQuantity, emptyQuantity, alertThreshold },
      create: { shopId, brandId, formatId, fullQuantity, emptyQuantity, alertThreshold },
      include: {
        shop: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        format: { select: { id: true, label: true } },
      },
    });

    await tx.stockMovement.create({
      data: {
        shopId,
        brandId,
        formatId,
        userId: auth.user.userId,
        type: "ADJUSTMENT",
        fullDelta,
        emptyDelta,
        reason,
        referenceType: "MANUAL_STOCK",
        referenceId: saved.id,
      },
    });

    return saved;
  });

  return NextResponse.json({ stock }, { status: 201 });
}
