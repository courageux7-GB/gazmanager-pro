"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, CheckCircle2, FileDown } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { formatCurrency, formatDate, toInputDate } from "@/lib/format";
import { downloadPdf } from "@/lib/exports";

interface Purchase {
  id: number;
  quantity: number;
  unitCost: number;
  totalCost: number;
  status: "ORDERED" | "RECEIVED" | "CANCELLED";
  deliveryDate: string;
  supplier: { id: number; name: string };
  shop: { id: number; name: string };
  brand: { id: number; name: string };
  format: { id: number; label: string };
}

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [shops, setShops] = useState<Array<{ id: number; name: string }>>([]);
  const [brands, setBrands] = useState<Array<{ id: number; name: string }>>([]);
  const [formats, setFormats] = useState<Array<{ id: number; label: string }>>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [shopId, setShopId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [formatId, setFormatId] = useState("");
  const [quantity, setQuantity] = useState("25");
  const [unitCost, setUnitCost] = useState("5400");
  const [status, setStatus] = useState<"ORDERED" | "RECEIVED">("RECEIVED");
  const [deliveryDate, setDeliveryDate] = useState(toInputDate(new Date()));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [refRes, purRes] = await Promise.all([
        fetch("/api/referential", { cache: "no-store" }),
        fetch("/api/purchases", { cache: "no-store" }),
      ]);
      if (refRes.ok) {
        const r = await refRes.json();
        setShops(r.shops ?? []);
        setBrands(r.brands ?? []);
        setFormats(r.formats ?? []);
        setSuppliers(r.suppliers ?? []);
      }
      if (purRes.ok) setPurchases((await purRes.json()).purchases ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: Number(supplierId),
          shopId: Number(shopId),
          brandId: Number(brandId),
          formatId: Number(formatId),
          quantity: Number(quantity),
          unitCost: Number(unitCost || 0),
          status,
          deliveryDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Impossible d'enregistrer l'approvisionnement.");
        setSubmitting(false);
        return;
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmReceipt(p: Purchase) {
    if (!confirm(`Valider la réception de ${p.quantity} × ${p.brand.name} ${p.format.label} ?`)) return;
    await fetch(`/api/purchases/${p.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "RECEIVED" }),
    });
    await loadData();
  }

  function handleExportPdf() {
    downloadPdf({
      title: "Journal des Approvisionnements Fournisseurs",
      subtitle: `${purchases.length} opération(s)`,
      filename: `approvisionnements_${new Date().toISOString().slice(0, 10)}.pdf`,
      headers: ["Date", "Fournisseur", "Boutique", "Produit", "Qté", "Coût Total", "Statut"],
      rows: purchases.map((p) => [
        formatDate(p.deliveryDate),
        p.supplier.name,
        p.shop.name,
        `${p.brand.name} ${p.format.label}`,
        p.quantity,
        formatCurrency(p.totalCost),
        p.status === "RECEIVED" ? "Réceptionné" : p.status === "ORDERED" ? "En attente" : "Annulé",
      ]),
      orientation: "landscape",
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Approvisionnements (Achats)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Achats fournisseurs avec incrémentation automatique des bouteilles pleines et journal d&apos;entrée.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
              if (!supplierId && suppliers[0]) setSupplierId(String(suppliers[0].id));
              if (!shopId && shops[0]) setShopId(String(shops[0].id));
              if (!brandId && brands[0]) setBrandId(String(brands[0].id));
              if (!formatId && formats[0]) setFormatId(String(formats[0].id));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nouvel approvisionnement
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Fournisseur</th>
                <th className="px-4 py-3 font-semibold">Boutique</th>
                <th className="px-4 py-3 font-semibold">Produit</th>
                <th className="px-4 py-3 font-semibold text-center">Qté</th>
                <th className="px-4 py-3 font-semibold text-right">Coût total</th>
                <th className="px-4 py-3 font-semibold">Statut</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
                    Chargement...
                  </td>
                </tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(p.deliveryDate)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{p.supplier.name}</td>
                    <td className="px-4 py-3 text-slate-700">{p.shop.name}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {p.brand.name} {p.format.label}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-sky-700">+{p.quantity}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(p.totalCost)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-lg px-2.5 py-0.5 text-xs font-semibold ${
                          p.status === "RECEIVED"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {p.status === "RECEIVED" ? "Réceptionné" : "En attente"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.status === "ORDERED" && (
                        <button
                          type="button"
                          onClick={() => confirmReceipt(p)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Réceptionner
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Enregistrer un approvisionnement"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Fournisseur</label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Boutique</label>
              <select
                required
                value={shopId}
                onChange={(e) => setShopId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Marque</label>
              <select
                required
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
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
                value={formatId}
                onChange={(e) => setFormatId(e.target.value)}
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
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Quantité</label>
              <input
                type="number"
                required
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Coût unit.</label>
              <input
                type="number"
                min={0}
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Date</label>
              <input
                type="date"
                required
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Statut</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "ORDERED" | "RECEIVED")}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="RECEIVED">Réceptionné (alimente le stock immédiatement)</option>
              <option value="ORDERED">En attente de livraison</option>
            </select>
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
