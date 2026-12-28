import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRoles, badRequestResponse } from "@/lib/auth";
import { priceGridSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireAuth();
  if (auth.response) return auth.response;

  const priceGrids = await prisma.priceGrid.findMany({
    include: {
      brand: { select: { id: true, name: true } },
      format: { select: { id: true, label: true } },
    },
    orderBy: [{ brand: { name: "asc" } }, { format: { weightKg: "asc" } }],
  });

  return NextResponse.json({
    priceGrids: priceGrids.map((g) => ({
      ...g,
      rechargePrice: Number(g.rechargePrice),
      newBottlePrice: Number(g.newBottlePrice),
      costPrice: Number(g.costPrice),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const parsed = priceGridSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const grid = await prisma.priceGrid.upsert({
    where: {
      brandId_formatId: {
        brandId: parsed.data.brandId,
        formatId: parsed.data.formatId,
      },
    },
    update: {
      rechargePrice: parsed.data.rechargePrice,
      newBottlePrice: parsed.data.newBottlePrice,
      costPrice: parsed.data.costPrice,
    },
    create: parsed.data,
    include: {
      brand: { select: { id: true, name: true } },
      format: { select: { id: true, label: true } },
    },
  });

  return NextResponse.json(
    {
      priceGrid: {
        ...grid,
        rechargePrice: Number(grid.rechargePrice),
        newBottlePrice: Number(grid.newBottlePrice),
        costPrice: Number(grid.costPrice),
      },
    },
    { status: 201 }
  );
}
