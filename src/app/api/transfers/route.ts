import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { transferCreateSchema } from "@/lib/validators";
import type { TransferStatus } from "@prisma/client";

export async function GET(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const where: { status?: TransferStatus } =
    status === "PENDING" || status === "APPROVED" || status === "REJECTED" ? { status } : {};

  const transfers = await prisma.transfer.findMany({
    where,
    include: {
      brand: { select: { id: true, name: true } },
      format: { select: { id: true, label: true } },
      fromShop: { select: { id: true, name: true } },
      toShop: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  return NextResponse.json({ transfers });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const parsed = transferCreateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const { fromShopId, toShopId, brandId, formatId, quantity } = parsed.data;

  const sourceStock = await prisma.gasStock.findUnique({
    where: { shopId_brandId_formatId: { shopId: fromShopId, brandId, formatId } },
  });

  if (!sourceStock || sourceStock.fullQuantity < quantity) {
    return badRequestResponse(
      `Stock plein source insuffisant (${sourceStock?.fullQuantity ?? 0} disponible(s)).`
    );
  }

  const transfer = await prisma.transfer.create({
    data: { fromShopId, toShopId, brandId, formatId, quantity, status: "PENDING" },
    include: {
      brand: { select: { id: true, name: true } },
      format: { select: { id: true, label: true } },
      fromShop: { select: { id: true, name: true } },
      toShop: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ transfer }, { status: 201 });
}
