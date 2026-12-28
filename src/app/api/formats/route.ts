import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRoles, badRequestResponse } from "@/lib/auth";
import { formatSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireAuth();
  if (auth.response) return auth.response;
  const formats = await prisma.bottleFormat.findMany({ orderBy: { weightKg: "asc" } });
  return NextResponse.json({
    formats: formats.map((f) => ({ ...f, weightKg: Number(f.weightKg) })),
  });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const parsed = formatSchema.safeParse(await request.json());
    if (!parsed.success) {
      return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
    }
    const format = await prisma.bottleFormat.create({ data: parsed.data });
    return NextResponse.json(
      { format: { ...format, weightKg: Number(format.weightKg) } },
      { status: 201 }
    );
  } catch {
    return badRequestResponse("Ce format existe déjà.");
  }
}
