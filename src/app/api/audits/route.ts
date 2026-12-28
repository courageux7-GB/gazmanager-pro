import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { auditCreateSchema } from "@/lib/validators";
import { sendAuditNotificationEmail } from "@/lib/mailer";

export async function GET(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "SUPERVISOR"]);
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const shopId = Number(searchParams.get("shopId") || 0);

  const audits = await prisma.physicalAudit.findMany({
    where: shopId > 0 ? { shopId } : {},
    include: {
      shop: { select: { id: true, name: true } },
      brand: { select: { id: true, name: true } },
      format: { select: { id: true, label: true } },
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  return NextResponse.json({ audits });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "SUPERVISOR"]);
  if (auth.response) return auth.response;

  const parsed = auditCreateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const { shopId, brandId, formatId, physicalFull, physicalEmpty, notes } = parsed.data;

  const stock = await prisma.gasStock.findUnique({
    where: { shopId_brandId_formatId: { shopId, brandId, formatId } },
  });

  const theoreticalFull = stock?.fullQuantity ?? 0;
  const theoreticalEmpty = stock?.emptyQuantity ?? 0;
  const fullDiscrepancy = physicalFull - theoreticalFull;
  const emptyDiscrepancy = physicalEmpty - theoreticalEmpty;

  const audit = await prisma.physicalAudit.create({
    data: {
      shopId,
      brandId,
      formatId,
      userId: auth.user.userId,
      theoreticalFull,
      theoreticalEmpty,
      physicalFull,
      physicalEmpty,
      fullDiscrepancy,
      emptyDiscrepancy,
      notes: notes ?? null,
    },
    include: {
      shop: { select: { id: true, name: true } },
      brand: { select: { id: true, name: true } },
      format: { select: { id: true, label: true } },
      user: { select: { id: true, name: true } },
    },
  });

  // Notifier tous les Super Administrateurs (in-app + e-mail automatique)
  const superAdmins = await prisma.user.findMany({
    where: { role: "SUPER_ADMIN" },
    select: { id: true, email: true },
  });

  if (superAdmins.length > 0) {
    const hasDiscrepancy = fullDiscrepancy !== 0 || emptyDiscrepancy !== 0;
    await prisma.notification.createMany({
      data: superAdmins.map((admin) => ({
        userId: admin.id,
        title: hasDiscrepancy
          ? "Audit physique : écart détecté"
          : "Audit physique conforme",
        message: `${audit.user.name} a audité ${audit.shop.name} (${audit.brand.name} ${audit.format.label}) — Écart pleines : ${fullDiscrepancy >= 0 ? `+${fullDiscrepancy}` : fullDiscrepancy}, vides : ${emptyDiscrepancy >= 0 ? `+${emptyDiscrepancy}` : emptyDiscrepancy}.`,
        type: hasDiscrepancy ? "warning" : "info",
      })),
    });

    await sendAuditNotificationEmail({
      recipients: superAdmins.map((a) => a.email),
      auditorName: audit.user.name,
      shopName: audit.shop.name,
      brandName: audit.brand.name,
      formatLabel: audit.format.label,
      theoreticalFull,
      physicalFull,
      fullDiscrepancy,
      theoreticalEmpty,
      physicalEmpty,
      emptyDiscrepancy,
      notes: audit.notes,
    });
  }

  return NextResponse.json({ audit }, { status: 201 });
}
