import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const shopIdParam = searchParams.get("shopId");
  const shopId = shopIdParam && Number(shopIdParam) > 0 ? Number(shopIdParam) : null;
  const shopWhere = shopId ? { shopId } : {};

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);

  const [
    todayGasSales,
    todayAccessorySales,
    todayExpenses,
    gasStocks,
    accessories,
    last7DaysGas,
    last7DaysAcc,
    shops,
    recentAuditsCount,
  ] = await Promise.all([
    prisma.gasSale.findMany({
      where: { ...shopWhere, createdAt: { gte: startOfToday } },
      include: {
        shop: { select: { name: true } },
        brand: { select: { name: true } },
        format: { select: { label: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.accessorySale.findMany({
      where: { ...shopWhere, createdAt: { gte: startOfToday } },
      include: {
        shop: { select: { name: true } },
        accessory: { select: { name: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.expense.findMany({
      where: { ...shopWhere, expenseDate: { gte: startOfToday } },
      include: { shop: { select: { name: true } } },
      orderBy: { expenseDate: "desc" },
    }),
    prisma.gasStock.findMany({
      where: shopWhere,
      include: {
        shop: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        format: { select: { id: true, label: true } },
      },
      orderBy: [{ shop: { name: "asc" } }, { fullQuantity: "asc" }],
    }),
    prisma.accessory.findMany({
      where: { isActive: true },
      orderBy: { stockQuantity: "asc" },
    }),
    prisma.gasSale.findMany({
      where: { ...shopWhere, createdAt: { gte: sevenDaysAgo } },
      select: { totalPrice: true, createdAt: true },
    }),
    prisma.accessorySale.findMany({
      where: { ...shopWhere, createdAt: { gte: sevenDaysAgo } },
      select: { totalPrice: true, createdAt: true },
    }),
    prisma.shop.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.physicalAudit.count({
      where: { ...shopWhere, createdAt: { gte: startOfToday } },
    }),
  ]);

  const gasSalesTotal = todayGasSales.reduce((s, r) => s + Number(r.totalPrice), 0);
  const accessorySalesTotal = todayAccessorySales.reduce((s, r) => s + Number(r.totalPrice), 0);
  const expensesTotal = todayExpenses.reduce((s, r) => s + Number(r.amount), 0);
  const totalRevenue = gasSalesTotal + accessorySalesTotal;
  const netBalance = totalRevenue - expensesTotal;

  const lowGasStocks = gasStocks.filter((st) => st.fullQuantity <= st.alertThreshold);
  const lowAccessories = accessories.filter((a) => a.stockQuantity <= a.alertThreshold);
  const lowStockAlertsCount = lowGasStocks.length + lowAccessories.length;

  // Courbe 7 jours (Total, Gaz, Accessoires)
  const dayKeys: Array<{ key: string; label: string }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const label = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    dayKeys.push({ key, label });
  }

  const sumByDay = (list: Array<{ totalPrice: unknown; createdAt: Date }>) =>
    dayKeys.map(({ key }) =>
      list
        .filter((item) => {
          const d = new Date(item.createdAt);
          const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          return k === key;
        })
        .reduce((acc, item) => acc + Number(item.totalPrice), 0)
    );

  const gasSeries = sumByDay(last7DaysGas);
  const accSeries = sumByDay(last7DaysAcc);
  const totalSeries = dayKeys.map((_, idx) => gasSeries[idx] + accSeries[idx]);

  return NextResponse.json({
    shops,
    kpis: {
      gasSalesTotal,
      gasSalesCount: todayGasSales.length,
      accessorySalesTotal,
      accessorySalesCount: todayAccessorySales.length,
      totalRevenue,
      expensesTotal,
      expensesCount: todayExpenses.length,
      netBalance,
      lowStockAlertsCount,
      auditsToday: recentAuditsCount,
    },
    lowGasStocks,
    lowAccessories: lowAccessories.map((a) => ({
      id: a.id,
      name: a.name,
      stockQuantity: a.stockQuantity,
      alertThreshold: a.alertThreshold,
    })),
    salesChart: {
      labels: dayKeys.map((d) => d.label),
      series: [
        { name: "Total (Gaz + Acc.)", color: "#1d4ed8", data: totalSeries },
        { name: "Ventes Gaz", color: "#ea580c", data: gasSeries },
        { name: "Ventes Accessoires", color: "#059669", data: accSeries },
      ],
    },
    dailyReport: {
      todayGasSales: todayGasSales.map((s) => ({
        receiptNumber: s.receiptNumber,
        shopName: s.shop.name,
        label: `${s.brand.name} ${s.format.label}`,
        saleType: s.saleType,
        quantity: s.quantity,
        totalPrice: Number(s.totalPrice),
        createdAt: s.createdAt,
      })),
      todayAccessorySales: todayAccessorySales.map((s) => ({
        receiptNumber: s.receiptNumber,
        shopName: s.shop.name,
        accessoryName: s.accessory.name,
        quantity: s.quantity,
        totalPrice: Number(s.totalPrice),
        createdAt: s.createdAt,
      })),
      todayExpenses: todayExpenses.map((e) => ({
        shopName: e.shop.name,
        category: e.category,
        description: e.description,
        amount: Number(e.amount),
      })),
      gasStocks: gasStocks.map((st) => ({
        shopName: st.shop.name,
        label: `${st.brand.name} ${st.format.label}`,
        fullQuantity: st.fullQuantity,
        emptyQuantity: st.emptyQuantity,
        alertThreshold: st.alertThreshold,
      })),
    },
  });
}
