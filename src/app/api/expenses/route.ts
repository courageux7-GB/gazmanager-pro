import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles, badRequestResponse } from "@/lib/auth";
import { expenseSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const shopId = Number(searchParams.get("shopId") || 0);
  const category = searchParams.get("category");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const where: {
    shopId?: number;
    category?: string;
    expenseDate?: { gte?: Date; lte?: Date };
  } = {};

  if (shopId > 0) where.shopId = shopId;
  if (category) where.category = category;
  if (from || to) {
    where.expenseDate = {};
    if (from) where.expenseDate.gte = new Date(`${from}T00:00:00`);
    if (to) where.expenseDate.lte = new Date(`${to}T23:59:59`);
  }

  const expenses = await prisma.expense.findMany({
    where,
    include: {
      shop: { select: { id: true, name: true } },
      user: { select: { id: true, name: true } },
    },
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    take: 500,
  });

  return NextResponse.json({
    expenses: expenses.map((e) => ({ ...e, amount: Number(e.amount) })),
  });
}

export async function POST(request: Request) {
  const auth = await requireRoles(["SUPER_ADMIN", "MANAGER"]);
  if (auth.response) return auth.response;

  const parsed = expenseSchema.safeParse(await request.json());
  if (!parsed.success) {
    return badRequestResponse(parsed.error.issues[0]?.message ?? "Données invalides.");
  }

  const expense = await prisma.expense.create({
    data: {
      shopId: parsed.data.shopId,
      userId: auth.user.userId,
      category: parsed.data.category,
      description: parsed.data.description,
      amount: parsed.data.amount,
      expenseDate: new Date(parsed.data.expenseDate),
    },
    include: {
      shop: { select: { id: true, name: true } },
      user: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json(
    { expense: { ...expense, amount: Number(expense.amount) } },
    { status: 201 }
  );
}
