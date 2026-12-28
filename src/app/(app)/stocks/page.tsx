"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Pencil, FileDown, FileSpreadsheet } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { formatDateTime } from "@/lib/format";
import { downloadCsv, downloadPdf } from "@/lib/exports";

interface GasStock {
  id: number;
  shopId: number;
  brandId: number;
  formatId: number;
  fullQuantity: number;
  emptyQuantity: number;
  alertThreshold: number;
  updatedAt: string;
  shop: { id: number; name: string };
  brand: { id: number; name: string };
  format: { id: number; label: string };
}

interface StockMovement {
  id: number;
  type: "IN" | "OUT" | "ADJUSTMENT";
  fullDelta: number;
  emptyDelta: number;
  reason: string;
  createdAt: string;
  shop: { id: number; name: string };
  brand: { id: number; name: string };
  format: { id: number; label: string };
  user: { id: number; name: string };
}

export default function StocksPage() {
  const [tab, setTab] = useState<"stocks" | "movements">("stocks");
  const [role, setRole] = useState<string | null>(null);
  const [stocks, setStocks] = useState<GasStock[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [shops, setShops] = useState<Array<{ id: number; name: string }>>([]);
  const [brands, setBrands] = useState<Array<{ id: number; name: string }>>([]);
  const [formats, setFormats] = useState<Array<{ id: number; label: string }>>([]);
  const [shopFilter, setShopFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GasStock | null>(null);
  const [formShopId, setFormShopId] = useState("");
  const [formBrandId, setFormBrandId] = useState("");
  const [formFormatId, setFormFormatId] = useState("");
  const [fullQty, setFullQty] = useState("0");
  const [emptyQty, setEmptyQty] = useState("0");
  const [threshold, setThreshold] = useState("5");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canModify = role === "SUPER_ADMIN" || role === "MANAGER";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = shopFilter ? `?shopId=${shopFilter}` : "";
      const [meRes, refRes, stRes, mvRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/referential", { cache: "no-store" }),
        fetch(`/api/gas-stocks${qs}`, { cache: "no-store" }),
        fetch(`/api/stock-movements${qs}`, { cache: "no-store" }),
      ]);
      if (meRes.ok) setRole((await meRes.json()).user.role);
      if (refRes.ok) {
        const r = await refRes.json();
        setShops(r.shops ?? []);
        setBrands(r.brands ?? []);
        setFormats(r.formats ?? []);
      }
      if (stRes.ok) setStocks((await stRes.json()).stocks ?? []);
      if (mvRes.ok) setMovements((await mvRes.json()).movements ?? []);
    } finally {
      setLoading(false);
    }
  }, [shopFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const url = editing ? `/api/gas-stocks/${editing.id}` : "/api/gas-stocks";
      const method = editing ? "PUT" : "POST";
      const payload = editing
        ? {
            fullQuantity: Number(fullQty),
            emptyQuantity: Number(emptyQty),
            alertThreshold: Number(threshold),
            reason,
          }
        : {
            shopId: Number(formShopId),
            brandId: Number(formBrandId),
            formatId: Number(formFormatId),
            fullQuantity: Number(fullQty),
            emptyQuantity: Number(emptyQty),
            alertThreshold: Number(threshold),
            reason: reason || "Initialisation du stock",
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Impossible d'enregistrer.");
        setSubmitting(false);
        return;
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  function handleExportCsv() {
    downloadCsv(
      `stocks_gaz_${new Date().toISOString().slice(0, 10)}.csv`,
      ["Boutique", "Marque", "Format", "Pleines", "Vides", "Seuil alerte", "Dernière MAJ"],
      stocks.map((s) => [
        s.shop.name,
        s.brand.name,
        s.format.label,
        s.fullQuantity,
        s.emptyQuantity,
        s.alertThreshold,
        formatDateTime(s.updatedAt),
      ])
    );
  }

  function handleExportPdf() {
    downloadPdf({
      title: "État des Stocks de Gaz (Pleines & Vides)",
      subtitle: `${stocks.length} référence(s)`,
      filename: `stocks_gaz_${new Date().toISOString().slice(0, 10)}.pdf`,
      headers: ["Boutique", "Marque & Format", "Pleines", "Vides", "Seuil", "État"],
      rows: stocks.map((s) => [
        s.shop.name,
        `${s.brand.name} ${s.format.label}`,
        s.fullQuantity,
        s.emptyQuantity,
        s.alertThreshold,
        s.fullQuantity <= s.alertThreshold ? "ALERTE" : "Normal",
      ]),
      accentColor: [3, 105, 161],
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Stocks & Mouvements
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Suivi temps réel des bouteilles pleines, vides, seuils d&apos;alerte et journal complet.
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
          {canModify && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setError(null);
                setFormShopId(String(shops[0]?.id ?? ""));
                setFormBrandId(String(brands[0]?.id ?? ""));
                setFormFormatId(String(formats[0]?.id ?? ""));
                setFullQty("0");
                setEmptyQty("0");
                setThreshold("5");
                setReason("");
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Initialiser un stock
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setTab("stocks")}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === "stocks" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            Stocks actuels ({stocks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("movements")}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === "movements" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            Journal des mouvements ({movements.length})
          </button>
        </div>

        <select
          value={shopFilter}
          onChange={(e) => setShopFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
        >
          <option value="">Toutes les boutiques</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {tab === "stocks" ? (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-semibold">Boutique</th>
                  <th className="px-5 py-3 font-semibold">Marque</th>
                  <th className="px-5 py-3 font-semibold">Format</th>
                  <th className="px-5 py-3 font-semibold text-center">Pleines</th>
                  <th className="px-5 py-3 font-semibold text-center">Vides</th>
                  <th className="px-5 py-3 font-semibold text-center">Seuil</th>
                  <th className="px-5 py-3 font-semibold">État</th>
                  {canModify && <th className="px-5 py-3 font-semibold text-right">Ajuster</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-xs text-slate-500">
                      Chargement...
                    </td>
                  </tr>
                ) : (
                  stocks.map((st) => {
                    const low = st.fullQuantity <= st.alertThreshold;
                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-medium text-slate-800">{st.shop.name}</td>
                        <td className="px-5 py-3 font-semibold text-slate-900">{st.brand.name}</td>
                        <td className="px-5 py-3">
                          <span className="inline-flex rounded-lg bg-slate-100 text-slate-700 px-2 py-0.5 text-xs font-medium">
                            {st.format.label}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-center font-bold text-slate-900">
                          {st.fullQuantity}
                        </td>
                        <td className="px-5 py-3 text-center text-slate-600">{st.emptyQuantity}</td>
                        <td className="px-5 py-3 text-center text-slate-500">{st.alertThreshold}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-flex rounded-lg px-2.5 py-0.5 text-xs font-semibold ${
                              low ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {low ? "Stock bas" : "Normal"}
                          </span>
                        </td>
                        {canModify && (
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(st);
                                setError(null);
                                setFullQty(String(st.fullQuantity));
                                setEmptyQty(String(st.emptyQuantity));
                                setThreshold(String(st.alertThreshold));
                                setReason("");
                                setModalOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                              title="Ajustement manuel avec motif"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Boutique</th>
                  <th className="px-4 py-3 font-semibold">Produit</th>
                  <th className="px-4 py-3 font-semibold text-center">Δ Pleines</th>
                  <th className="px-4 py-3 font-semibold text-center">Δ Vides</th>
                  <th className="px-4 py-3 font-semibold">Motif</th>
                  <th className="px-4 py-3 font-semibold">Acteur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(m.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-semibold ${
                          m.type === "IN"
                            ? "bg-emerald-50 text-emerald-700"
                            : m.type === "OUT"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {m.type === "IN" ? "Entrée" : m.type === "OUT" ? "Sortie" : "Ajustement"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{m.shop.name}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {m.brand.name} {m.format.label}
                    </td>
                    <td
                      className={`px-4 py-3 text-center font-bold ${
                        m.fullDelta > 0
                          ? "text-emerald-700"
                          : m.fullDelta < 0
                            ? "text-red-600"
                            : "text-slate-400"
                      }`}
                    >
                      {m.fullDelta > 0 ? `+${m.fullDelta}` : m.fullDelta}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-600">
                      {m.emptyDelta > 0 ? `+${m.emptyDelta}` : m.emptyDelta}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">{m.reason}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{m.user.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? `Ajuster — ${editing.shop.name} (${editing.brand.name} ${editing.format.label})`
            : "Initialiser un stock de gaz"
        }
        description="Tout ajustement manuel est enregistré dans le journal des mouvements."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {!editing && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Boutique</label>
                <select
                  required
                  value={formShopId}
                  onChange={(e) => setFormShopId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Marque</label>
                <select
                  required
                  value={formBrandId}
                  onChange={(e) => setFormBrandId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {brands.map((b) => (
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
                  {formats.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Bouteilles pleines
              </label>
              <input
                type="number"
                required
                min={0}
                value={fullQty}
                onChange={(e) => setFullQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Bouteilles vides
              </label>
              <input
                type="number"
                required
                min={0}
                value={emptyQty}
                onChange={(e) => setEmptyQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Seuil d&apos;alerte
              </label>
              <input
                type="number"
                required
                min={0}
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Motif obligatoire
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex: Régularisation suite à inventaire physique"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
