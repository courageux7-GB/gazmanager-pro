import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRoles, badRequestResponse } from "@/lib/auth";
import { brandSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireAuth();
  if (auth.response) return auth.response;
  const brands = await prisma.brand.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json({ brands });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const parsed = brandSchema.safeParse(await request.json());
    if (!parsed.success) {
      return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
    }
    const brand = await prisma.brand.create({ data: parsed.data });
    return NextResponse.json({ brand }, { status: 201 });
  } catch {
    return badRequestResponse("Cette marque existe déjà ou les données sont invalides.");
  }
}
