import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import type { MovementType } from "@prisma/client";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const shopId = Number(searchParams.get("shopId") || 0);
  const typeParam = searchParams.get("type");

  const where: { shopId?: number; type?: MovementType } = {};
  if (shopId > 0) where.shopId = shopId;
  if (typeParam === "IN" || typeParam === "OUT" || typeParam === "ADJUSTMENT") {
    where.type = typeParam;
  }

  const movements = await prisma.stockMovement.findMany({
    where,
    include: {
      shop: { select: { id: true, name: true } },
      brand: { select: { id: true, name: true } },
      format: { select: { id: true, label: true } },
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  return NextResponse.json({ movements });
}
