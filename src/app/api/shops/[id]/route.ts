import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { shopSchema } from "@/lib/validators";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const { id } = await context.params;
  const shopId = Number(id);
  if (!Number.isInteger(shopId) || shopId <= 0) {
    return badRequestResponse("Identifiant invalide.");
  }

  try {
    const body = await request.json();
    const parsed = shopSchema.safeParse(body);
    if (!parsed.success) {
      return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
    }

    const shop = await prisma.shop.update({
      where: { id: shopId },
      data: {
        name: parsed.data.name,
        location: parsed.data.location ?? null,
        phone: parsed.data.phone ?? null,
        isActive: parsed.data.isActive,
        managerId: parsed.data.managerId ?? null,
      },
      include: { manager: { select: { id: true, name: true } } },
    });

    return NextResponse.json({ shop });
  } catch (error) {
    console.error("Update shop error:", error);
    return NextResponse.json({ error: "Impossible de modifier la boutique." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  const { id } = await context.params;
  const shopId = Number(id);
  if (!Number.isInteger(shopId) || shopId <= 0) {
    return badRequestResponse("Identifiant invalide.");
  }

  try {
    await prisma.shop.delete({ where: { id: shopId } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Impossible de supprimer la boutique." }, { status: 500 });
  }
}
