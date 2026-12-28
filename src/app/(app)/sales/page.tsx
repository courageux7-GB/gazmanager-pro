"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { Plus, Printer, Pencil, Trash2, FileDown, FileSpreadsheet } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { downloadCsv, downloadPdf, downloadReceiptPdf } from "@/lib/exports";

interface GasSale {
  id: number;
  receiptNumber: string;
  shopId: number;
  brandId: number;
  formatId: number;
  saleType: "RECHARGE" | "NEW_BOTTLE";
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  profit: number | null;
  customerName: string | null;
  createdAt: string;
  shop: { id: number; name: string };
  brand: { id: number; name: string };
  format: { id: number; label: string };
  user: { id: number; name: string };
}

interface RefData {
  shops: Array<{ id: number; name: string; isActive: boolean }>;
  brands: Array<{ id: number; name: string }>;
  formats: Array<{ id: number; label: string }>;
  priceGrids: Array<{
    brandId: number;
    formatId: number;
    rechargePrice: number;
    newBottlePrice: number;
  }>;
}

export default function GasSalesPage() {
  const [role, setRole] = useState<"SUPER_ADMIN" | "MANAGER" | "SUPERVISOR" | null>(null);
  const [sales, setSales] = useState<GasSale[]>([]);
  const [ref, setRef] = useState<RefData>({ shops: [], brands: [], formats: [], priceGrids: [] });
  const [loading, setLoading] = useState(true);

  // Filtres multi-critères
  const [shopFilter, setShopFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Modale création
  const [createOpen, setCreateOpen] = useState(false);
  const [formShopId, setFormShopId] = useState("");
  const [formBrandId, setFormBrandId] = useState("");
  const [formFormatId, setFormFormatId] = useState("");
  const [formSaleType, setFormSaleType] = useState<"RECHARGE" | "NEW_BOTTLE">("RECHARGE");
  const [formQty, setFormQty] = useState("1");
  const [formCustomer, setFormCustomer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modale édition Super Admin
  const [editing, setEditing] = useState<GasSale | null>(null);
  const [editQty, setEditQty] = useState("1");
  const [editType, setEditType] = useState<"RECHARGE" | "NEW_BOTTLE">("RECHARGE");
  const [editUnitPrice, setEditUnitPrice] = useState("0");
  const [editReason, setEditReason] = useState("");

  const isSuperAdmin = role === "SUPER_ADMIN";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (shopFilter) params.set("shopId", shopFilter);
      if (brandFilter) params.set("brandId", brandFilter);
      if (typeFilter) params.set("saleType", typeFilter);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      const [meRes, refRes, salesRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/referential", { cache: "no-store" }),
        fetch(`/api/gas-sales?${params.toString()}`, { cache: "no-store" }),
      ]);
      if (meRes.ok) setRole((await meRes.json()).user.role);
      if (refRes.ok) setRef(await refRes.json());
      if (salesRes.ok) setSales((await salesRes.json()).sales ?? []);
    } finally {
      setLoading(false);
    }
  }, [shopFilter, brandFilter, typeFilter, fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeUnitPrice = useMemo(() => {
    const grid = ref.priceGrids.find(
      (g) => String(g.brandId) === formBrandId && String(g.formatId) === formFormatId
    );
    if (!grid) return 0;
    return formSaleType === "RECHARGE" ? grid.rechargePrice : grid.newBottlePrice;
  }, [ref.priceGrids, formBrandId, formFormatId, formSaleType]);

  function openReceipt(sale: GasSale) {
    downloadReceiptPdf({
      receiptNumber: sale.receiptNumber,
      date: sale.createdAt,
      shopName: sale.shop.name,
      sellerName: sale.user.name,
      customerName: sale.customerName,
      itemLabel: `Gaz ${sale.brand.name} ${sale.format.label}`,
      typeLabel: sale.saleType === "RECHARGE" ? "Recharge" : "Nouvelle bouteille",
      quantity: sale.quantity,
      unitPrice: sale.unitPrice,
      totalPrice: sale.totalPrice,
    });
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/gas-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: Number(formShopId),
          brandId: Number(formBrandId),
          formatId: Number(formFormatId),
          saleType: formSaleType,
          quantity: Number(formQty),
          customerName: formCustomer,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Impossible d'enregistrer la vente.");
        setSubmitting(false);
        return;
      }
      setCreateOpen(false);
      setFormQty("1");
      setFormCustomer("");
      await loadData();
      if (data.sale) openReceipt(data.sale);
    } catch {
      setError("Erreur réseau.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/gas-sales/${editing.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantity: Number(editQty),
          saleType: editType,
          unitPrice: Number(editUnitPrice),
          customerName: editing.customerName,
          reason: editReason || "Correction Super Admin",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Impossible de modifier la vente.");
        setSubmitting(false);
        return;
      }
      setEditing(null);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(sale: GasSale) {
    if (!confirm(`Supprimer la vente ${sale.receiptNumber} et réajuster le stock ?`)) return;
    const res = await fetch(`/api/gas-sales/${sale.id}`, { method: "DELETE" });
    if (res.ok) await loadData();
  }

  function handleExportCsv() {
    downloadCsv(
      `ventes_gaz_${new Date().toISOString().slice(0, 10)}.csv`,
      ["Reçu", "Date", "Boutique", "Marque", "Format", "Type", "Qté", "Montant (FCFA)", "Vendeur"],
      sales.map((s) => [
        s.receiptNumber,
        formatDateTime(s.createdAt),
        s.shop.name,
        s.brand.name,
        s.format.label,
        s.saleType === "RECHARGE" ? "Recharge" : "Nouvelle bouteille",
        s.quantity,
        s.totalPrice,
        s.user.name,
      ])
    );
  }

  function handleExportPdf() {
    const total = sales.reduce((acc, s) => acc + s.totalPrice, 0);
    downloadPdf({
      title: "Journal des Ventes de Gaz",
      subtitle: `${sales.length} transaction(s)`,
      filename: `ventes_gaz_${new Date().toISOString().slice(0, 10)}.pdf`,
      headers: ["Reçu", "Date", "Boutique", "Produit", "Type", "Qté", "Total"],
      rows: sales.map((s) => [
        s.receiptNumber,
        formatDateTime(s.createdAt),
        s.shop.name,
        `${s.brand.name} ${s.format.label}`,
        s.saleType === "RECHARGE" ? "Recharge" : "Nouv. bouteille",
        s.quantity,
        formatCurrency(s.totalPrice),
      ]),
      footerRow: ["", "", "", "", "", "TOTAL", formatCurrency(total)],
      orientation: "landscape",
      accentColor: [29, 78, 216],
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Ventes de Gaz</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ventes de recharges et nouvelles bouteilles avec reçus PDF automatiques.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <FileDown className="h-4 w-4 text-red-600" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              if (!formShopId && ref.shops[0]) setFormShopId(String(ref.shops[0].id));
              if (!formBrandId && ref.brands[0]) setFormBrandId(String(ref.brands[0].id));
              if (!formFormatId && ref.formats[0]) setFormFormatId(String(ref.formats[0].id));
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nouvelle vente
          </button>
        </div>
      </div>

      {/* Filtres multi-critères */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={shopFilter}
          onChange={(e) => setShopFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="">Toutes les boutiques</option>
          {ref.shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="">Toutes les marques</option>
          {ref.brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="">Tous les types</option>
          <option value="RECHARGE">Recharge</option>
          <option value="NEW_BOTTLE">Nouvelle bouteille</option>
        </select>

        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
          aria-label="Date début"
        />

        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
          aria-label="Date fin"
        />
      </div>

      {/* Tableau */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Reçu</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Boutique</th>
                <th className="px-4 py-3 font-semibold">Produit</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold text-center">Qté</th>
                <th className="px-4 py-3 font-semibold text-right">Montant</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
                    Chargement...
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
                    Aucune vente trouvée.
                  </td>
                </tr>
              ) : (
                sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {sale.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(sale.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{sale.shop.name}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {sale.brand.name} {sale.format.label}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-semibold ${
                          sale.saleType === "RECHARGE"
                            ? "bg-blue-50 text-blue-700"
                            : "bg-purple-50 text-purple-700"
                        }`}
                      >
                        {sale.saleType === "RECHARGE" ? "Recharge" : "Nouv. bouteille"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center font-semibold">{sale.quantity}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                      {formatCurrency(sale.totalPrice)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openReceipt(sale)}
                          className="rounded-lg p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                          title="Télécharger le reçu PDF"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        {isSuperAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setError(null);
                                setEditing(sale);
                                setEditQty(String(sale.quantity));
                                setEditType(sale.saleType);
                                setEditUnitPrice(String(sale.unitPrice));
                                setEditReason("");
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 cursor-pointer"
                              title="Modifier (Super Admin)"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(sale)}
                              className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Annuler (Super Admin)"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modale création */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Enregistrer une vente de gaz"
        description="Le reçu PDF est téléchargé automatiquement après validation."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Boutique</label>
            <select
              required
              value={formShopId}
              onChange={(e) => setFormShopId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {ref.shops.filter((s) => s.isActive).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Marque</label>
              <select
                required
                value={formBrandId}
                onChange={(e) => setFormBrandId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {ref.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Format</label>
              <select
                required
                value={formFormatId}
                onChange={(e) => setFormFormatId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {ref.formats.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Type de vente
              </label>
              <select
                value={formSaleType}
                onChange={(e) => setFormSaleType(e.target.value as "RECHARGE" | "NEW_BOTTLE")}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="RECHARGE">Recharge (pleine -1, vide +1)</option>
                <option value="NEW_BOTTLE">Nouvelle bouteille (pleine -1)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Quantité</label>
              <input
                type="number"
                required
                min={1}
                value={formQty}
                onChange={(e) => setFormQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nom du client (optionnel)
            </label>
            <input
              type="text"
              value={formCustomer}
              onChange={(e) => setFormCustomer(e.target.value)}
              placeholder="Client comptoir"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between">
            <span className="text-xs text-slate-600">
              Tarif unitaire : <strong>{formatCurrency(activeUnitPrice)}</strong>
            </span>
            <span className="text-base font-bold text-slate-900">
              {formatCurrency(activeUnitPrice * Math.max(0, Number(formQty) || 0))}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {submitting ? "Validation..." : "Valider & Générer le reçu"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modale modification Super Admin */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={`Corriger la vente ${editing?.receiptNumber ?? ""}`}
        description="Le stock sera automatiquement réajusté et journalisé."
      >
        <form onSubmit={handleEdit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Type</label>
              <select
                value={editType}
                onChange={(e) => setEditType(e.target.value as "RECHARGE" | "NEW_BOTTLE")}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="RECHARGE">Recharge</option>
                <option value="NEW_BOTTLE">Nouvelle bouteille</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Quantité</label>
              <input
                type="number"
                required
                min={1}
                value={editQty}
                onChange={(e) => setEditQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Prix unitaire (FCFA)
            </label>
            <input
              type="number"
              required
              min={1}
              value={editUnitPrice}
              onChange={(e) => setEditUnitPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Motif de correction (obligatoire)
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              placeholder="Ex: Erreur de saisie quantité"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Enregistrer la correction
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
