import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { accessorySaleCreateSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const shopId = Number(searchParams.get("shopId") || 0);

  const sales = await prisma.accessorySale.findMany({
    where: shopId > 0 ? { shopId } : {},
    include: {
      shop: { select: { id: true, name: true } },
      accessory: { select: { id: true, name: true, category: true } },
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

  const parsed = accessorySaleCreateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const { shopId, accessoryId, quantity, customerName } = parsed.data;

  try {
    const sale = await prisma.$transaction(async (tx) => {
      const accessory = await tx.accessory.findUnique({ where: { id: accessoryId } });
      if (!accessory) throw new Error("NOT_FOUND");
      if (accessory.stockQuantity < quantity) {
        throw new Error(`INSUFFICIENT_STOCK:${accessory.stockQuantity}`);
      }

      const unitPrice = Number(accessory.price);
      const totalPrice = unitPrice * quantity;
      const profit = Math.max(0, totalPrice - Number(accessory.costPrice) * quantity);
      const receiptNumber = `ACC-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

      const created = await tx.accessorySale.create({
        data: {
          receiptNumber,
          shopId,
          accessoryId,
          userId: auth.user.userId,
          quantity,
          unitPrice,
          totalPrice,
          profit,
          customerName: customerName ?? null,
        },
        include: {
          shop: { select: { id: true, name: true } },
          accessory: { select: { id: true, name: true, category: true } },
          user: { select: { id: true, name: true } },
        },
      });

      const updatedAccessory = await tx.accessory.update({
        where: { id: accessoryId },
        data: { stockQuantity: { decrement: quantity } },
      });

      if (updatedAccessory.stockQuantity <= updatedAccessory.alertThreshold) {
        const recipients = await tx.user.findMany({
          where: { role: { in: ["SUPER_ADMIN", "MANAGER"] } },
          select: { id: true },
        });
        if (recipients.length > 0) {
          const isOut = updatedAccessory.stockQuantity === 0;
          await tx.notification.createMany({
            data: recipients.map((u) => ({
              userId: u.id,
              title: isOut ? "Rupture de stock accessoire" : "Stock faible accessoire",
              message: isOut
                ? `${updatedAccessory.name} est en rupture totale (0 en stock).`
                : `${updatedAccessory.name} n'a plus que ${updatedAccessory.stockQuantity} unité(s) en stock (seuil : ${updatedAccessory.alertThreshold}).`,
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
    if (error instanceof Error && error.message.startsWith("INSUFFICIENT_STOCK:")) {
      return badRequestResponse(
        `Stock accessoire insuffisant (${error.message.split(":")[1]} disponible(s)).`
      );
    }
    return NextResponse.json({ error: "Impossible d'enregistrer la vente." }, { status: 500 });
  }
}
