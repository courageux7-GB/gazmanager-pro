import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { transferUpdateSchema } from "@/lib/validators";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  const parsed = transferUpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  try {
    const transfer = await prisma.$transaction(async (tx) => {
      const existing = await tx.transfer.findUnique({
        where: { id },
        include: {
          fromShop: { select: { name: true } },
          toShop: { select: { name: true } },
        },
      });
      if (!existing) throw new Error("NOT_FOUND");
      if (existing.status !== "PENDING") throw new Error("ALREADY_PROCESSED");

      if (parsed.data.status === "APPROVED") {
        const src = await tx.gasStock.findUnique({
          where: {
            shopId_brandId_formatId: {
              shopId: existing.fromShopId,
              brandId: existing.brandId,
              formatId: existing.formatId,
            },
          },
        });
        if (!src || src.fullQuantity < existing.quantity) {
          throw new Error(`INSUFFICIENT_STOCK:${src?.fullQuantity ?? 0}`);
        }

        await tx.gasStock.update({
          where: { id: src.id },
          data: { fullQuantity: { decrement: existing.quantity } },
        });
        await tx.gasStock.upsert({
          where: {
            shopId_brandId_formatId: {
              shopId: existing.toShopId,
              brandId: existing.brandId,
              formatId: existing.formatId,
            },
          },
          update: { fullQuantity: { increment: existing.quantity } },
          create: {
            shopId: existing.toShopId,
            brandId: existing.brandId,
            formatId: existing.formatId,
            fullQuantity: existing.quantity,
            emptyQuantity: 0,
          },
        });

        await tx.stockMovement.createMany({
          data: [
            {
              shopId: existing.fromShopId,
              brandId: existing.brandId,
              formatId: existing.formatId,
              userId: auth.user.userId,
              type: "OUT",
              fullDelta: -existing.quantity,
              emptyDelta: 0,
              reason: `Transfert vers ${existing.toShop.name}`,
              referenceType: "TRANSFER",
              referenceId: existing.id,
            },
            {
              shopId: existing.toShopId,
              brandId: existing.brandId,
              formatId: existing.formatId,
              userId: auth.user.userId,
              type: "IN",
              fullDelta: existing.quantity,
              emptyDelta: 0,
              reason: `Transfert reçu de ${existing.fromShop.name}`,
              referenceType: "TRANSFER",
              referenceId: existing.id,
            },
          ],
        });
      }

      return tx.transfer.update({
        where: { id },
        data: { status: parsed.data.status },
        include: {
          brand: { select: { id: true, name: true } },
          format: { select: { id: true, label: true } },
          fromShop: { select: { id: true, name: true } },
          toShop: { select: { id: true, name: true } },
        },
      });
    });

    return NextResponse.json({ transfer });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("INSUFFICIENT_STOCK:")) {
      return badRequestResponse(
        `Stock source insuffisant (${error.message.split(":")[1]} disponible(s)).`
      );
    }
    return NextResponse.json({ error: "Impossible de traiter le transfert." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const id = Number((await context.params).id);
  await prisma.transfer.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
