import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRoles, badRequestResponse } from "@/lib/auth";
import { accessorySchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireAuth();
  if (auth.response) return auth.response;

  const accessories = await prisma.accessory.findMany({
    orderBy: { name: "asc" },
  });

  const isAdmin = auth.user.role === "SUPER_ADMIN";
  return NextResponse.json({
    accessories: accessories.map((a) => ({
      ...a,
      price: Number(a.price),
      costPrice: isAdmin ? Number(a.costPrice) : null,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const parsed = accessorySchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  try {
    const accessory = await prisma.accessory.create({ data: parsed.data });
    return NextResponse.json(
      {
        accessory: {
          ...accessory,
          price: Number(accessory.price),
          costPrice: Number(accessory.costPrice),
        },
      },
      { status: 201 }
    );
  } catch {
    return badRequestResponse("Un accessoire avec ce nom existe déjà.");
  }
}
