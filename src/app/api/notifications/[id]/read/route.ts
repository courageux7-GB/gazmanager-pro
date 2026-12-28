import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.response) return auth.response;

  const { id } = await context.params;

  await prisma.notification.updateMany({
    where: { id, userId: auth.user.userId },
    data: { readAt: new Date() },
  });

  return NextResponse.json({ success: true });
}
