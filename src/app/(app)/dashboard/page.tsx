"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Banknote,
  Receipt,
  TrendingUp,
  AlertTriangle,
  FileDown,
  RefreshCw,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { downloadDailyReportPdf } from "@/lib/exports";
import { SalesChart } from "@/components/ui/SalesChart";

interface DashboardResponse {
  shops: Array<{ id: number; name: string }>;
  kpis: {
    gasSalesTotal: number;
    gasSalesCount: number;
    accessorySalesTotal: number;
    accessorySalesCount: number;
    totalRevenue: number;
    expensesTotal: number;
    expensesCount: number;
    netBalance: number;
    lowStockAlertsCount: number;
    auditsToday: number;
  };
  lowGasStocks: Array<{
    id: number;
    fullQuantity: number;
    emptyQuantity: number;
    alertThreshold: number;
    shop: { id: number; name: string };
    brand: { id: number; name: string };
    format: { id: number; label: string };
  }>;
  lowAccessories: Array<{
    id: number;
    name: string;
    stockQuantity: number;
    alertThreshold: number;
  }>;
  salesChart: {
    labels: string[];
    series: Array<{ name: string; color: string; data: number[] }>;
  };
  dailyReport: {
    todayGasSales: Array<{
      receiptNumber: string;
      shopName: string;
      label: string;
      saleType: "RECHARGE" | "NEW_BOTTLE";
      quantity: number;
      totalPrice: number;
    }>;
    todayAccessorySales: Array<{
      receiptNumber: string;
      shopName: string;
      accessoryName: string;
      quantity: number;
      totalPrice: number;
    }>;
    todayExpenses: Array<{
      shopName: string;
      category: string;
      description: string;
      amount: number;
    }>;
    gasStocks: Array<{
      shopName: string;
      label: string;
      fullQuantity: number;
      emptyQuantity: number;
      alertThreshold: number;
    }>;
  };
}

export default function DashboardPage() {
  const [shopId, setShopId] = useState("");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = shopId ? `?shopId=${shopId}` : "";
      const res = await fetch(`/api/dashboard${qs}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleDailyPdf() {
    if (!data) return;
    const selectedShop = data.shops.find((s) => String(s.id) === shopId);
    downloadDailyReportPdf({
      shopLabel: selectedShop ? selectedShop.name : "Toutes les boutiques",
      dateLabel: formatDate(new Date()),
      gasSalesTotal: data.kpis.gasSalesTotal,
      accessorySalesTotal: data.kpis.accessorySalesTotal,
      expensesTotal: data.kpis.expensesTotal,
      netBalance: data.kpis.netBalance,
      gasSalesRows: data.dailyReport.todayGasSales.map((s) => [
        s.receiptNumber,
        s.shopName,
        s.label,
        s.saleType === "RECHARGE" ? "Recharge" : "Nouv. bouteille",
        s.quantity,
        formatCurrency(s.totalPrice),
      ]),
      accessorySalesRows: data.dailyReport.todayAccessorySales.map((s) => [
        s.receiptNumber,
        s.shopName,
        s.accessoryName,
        s.quantity,
        formatCurrency(s.totalPrice),
      ]),
      expenseRows: data.dailyReport.todayExpenses.map((e) => [
        e.shopName,
        e.category,
        e.description,
        formatCurrency(e.amount),
      ]),
      stockRows: data.dailyReport.gasStocks.map((st) => [
        st.shopName,
        st.label,
        st.fullQuantity,
        st.emptyQuantity,
        st.alertThreshold,
        st.fullQuantity <= st.alertThreshold ? "ALERTE" : "Normal",
      ]),
    });
  }

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Tableau de bord</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={shopId}
            onChange={(e) => setShopId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="">Toutes les boutiques</option>
            {data.shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleDailyPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <FileDown className="h-4 w-4" />
            Rapport Journalier PDF
          </button>

          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualiser
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              CA Journalier Total
            </span>
            <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Banknote className="h-5 w-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-3">
            {formatCurrency(data.kpis.totalRevenue)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Gaz : {formatCurrency(data.kpis.gasSalesTotal)} • Acc. :{" "}
            {formatCurrency(data.kpis.accessorySalesTotal)}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Dépenses du Jour
            </span>
            <div className="h-9 w-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-3">
            {formatCurrency(data.kpis.expensesTotal)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {data.kpis.expensesCount} dépense(s) enregistrée(s)
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Solde Net du Jour
            </span>
            <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <p
            className={`text-2xl font-bold mt-3 ${
              data.kpis.netBalance >= 0 ? "text-slate-900" : "text-red-600"
            }`}
          >
            {formatCurrency(data.kpis.netBalance)}
          </p>
          <p className="text-xs text-slate-500 mt-1">CA − Dépenses</p>
        </div>

        <Link
          href="/stocks"
          className="rounded-2xl bg-white border border-slate-200 hover:border-amber-300 p-5 shadow-xs transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Alertes Stock Bas
            </span>
            <div
              className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                data.kpis.lowStockAlertsCount > 0
                  ? "bg-red-50 text-red-600"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-3">
            {data.kpis.lowStockAlertsCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {data.kpis.auditsToday} audit(s) physique(s) aujourd&apos;hui
          </p>
        </Link>
      </div>

      {/* Graphique 7j pleine largeur */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Évolution des ventes (7 jours)
        </h2>
        <SalesChart labels={data.salesChart.labels} series={data.salesChart.series} />
      </div>
    </div>
  );
}
