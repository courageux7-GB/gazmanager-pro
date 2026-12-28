import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRoles, badRequestResponse } from "@/lib/auth";
import { shopSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireAuth();
  if (auth.response) return auth.response;

  const shops = await prisma.shop.findMany({
    include: {
      manager: { select: { id: true, name: true, email: true } },
      _count: { select: { gasStocks: true, gasSales: true, expenses: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ shops });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const body = await request.json();
    const parsed = shopSchema.safeParse(body);
    if (!parsed.success) {
      return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
    }

    const shop = await prisma.shop.create({
      data: {
        name: parsed.data.name,
        location: parsed.data.location ?? null,
        phone: parsed.data.phone ?? null,
        isActive: parsed.data.isActive,
        managerId: parsed.data.managerId ?? null,
      },
      include: { manager: { select: { id: true, name: true } } },
    });

    return NextResponse.json({ shop }, { status: 201 });
  } catch (error) {
    console.error("Create shop error:", error);
    return NextResponse.json({ error: "Impossible de créer la boutique." }, { status: 500 });
  }
}
