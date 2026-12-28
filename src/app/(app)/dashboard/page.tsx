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
  Package,
  ClipboardCheck,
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
          <p className="text-sm text-slate-500 mt-0.5">
            Pilotage financier journalier (gaz + accessoires), dépenses et alertes de stock.
          </p>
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
          <p className="text-xs text-slate-500 mt-1">Recettes journalières moins dépenses</p>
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

      {/* Graphique 7j + Alertes Stock Bas */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Évolution des ventes (7 derniers jours)
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Chiffre d&apos;affaires cumulé : gaz domestique et accessoires
          </p>
          <SalesChart labels={data.salesChart.labels} series={data.salesChart.series} />
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Alertes de stock</h2>
                <p className="text-xs text-slate-500">Stock plein inférieur ou égal au seuil</p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                  data.kpis.lowStockAlertsCount > 0
                    ? "bg-red-50 text-red-700 border border-red-200/80"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {data.kpis.lowStockAlertsCount}
              </span>
            </div>

            {data.lowGasStocks.length === 0 && data.lowAccessories.length === 0 ? (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-6 text-center text-xs text-emerald-700 font-medium">
                Tous les niveaux de stock sont conformes aux seuils définis.
              </div>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {data.lowGasStocks.map((st) => {
                  const ratio =
                    st.alertThreshold > 0
                      ? Math.min(100, Math.round((st.fullQuantity / st.alertThreshold) * 100))
                      : 0;
                  const critical = ratio <= 55;
                  return (
                    <div
                      key={`g-${st.id}`}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {st.brand.name} {st.format.label}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">{st.shop.name}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-bold ${
                            critical
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {st.fullQuantity} / {st.alertThreshold} pl.
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            critical ? "bg-red-500" : "bg-amber-500"
                          }`}
                          style={{ width: `${Math.max(8, ratio)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {data.lowAccessories.map((acc) => (
                  <div
                    key={`a-${acc.id}`}
                    className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-3 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <Package className="h-4 w-4 text-amber-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{acc.name}</p>
                        <p className="text-[11px] text-slate-500">
                          Accessoire (seuil : {acc.alertThreshold})
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-amber-100 text-amber-800 px-2 py-0.5 font-bold">
                      {acc.stockQuantity}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <Link
              href="/stocks"
              className="font-semibold text-slate-600 hover:text-slate-900 transition-colors"
            >
              Voir tous les stocks
            </Link>
            <Link
              href="/purchases"
              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 px-2.5 py-1.5 font-semibold transition-colors"
            >
              Approvisionner
            </Link>
          </div>
        </div>
      </div>

      {/* Synthèse rapide */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">Ventes Gaz Aujourd&apos;hui</p>
            <p className="text-lg font-bold text-slate-900 mt-1">
              {data.kpis.gasSalesCount} vente(s) — {formatCurrency(data.kpis.gasSalesTotal)}
            </p>
          </div>
          <Link href="/sales" className="text-xs font-semibold text-blue-600 hover:underline">
            Ouvrir
          </Link>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">Audits Physiques</p>
            <p className="text-lg font-bold text-slate-900 mt-1">
              {data.kpis.auditsToday} contrôle(s) effectué(s) aujourd&apos;hui
            </p>
          </div>
          <ClipboardCheck className="h-5 w-5 text-blue-600" />
        </div>
      </div>
    </div>
  );
}
