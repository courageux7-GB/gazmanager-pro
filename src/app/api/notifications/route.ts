import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (auth.response) return auth.response;

  const notifications = await prisma.notification.findMany({
    where: { userId: auth.user.userId },
    orderBy: { createdAt: "desc" },
    take: 25,
  });

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH() {
  const auth = await requireAuth();
  if (auth.response) return auth.response;

  await prisma.notification.updateMany({
    where: { userId: auth.user.userId, readAt: null },
    data: { readAt: new Date() },
  });

  return NextResponse.json({ success: true });
}
