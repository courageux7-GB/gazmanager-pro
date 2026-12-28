"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, FileDown, Check, X, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { formatDateTime } from "@/lib/format";
import { downloadPdf } from "@/lib/exports";

interface TransferRecord {
  id: number;
  quantity: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  brand: { id: number; name: string };
  format: { id: number; label: string };
  fromShop: { id: number; name: string };
  toShop: { id: number; name: string };
}

const STATUS_META = {
  PENDING: { label: "En attente", cls: "bg-amber-50 text-amber-700" },
  APPROVED: { label: "Approuvé", cls: "bg-emerald-50 text-emerald-700" },
  REJECTED: { label: "Rejeté", cls: "bg-red-50 text-red-700" },
};

export default function TransfersPage() {
  const [role, setRole] = useState<string | null>(null);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [shops, setShops] = useState<Array<{ id: number; name: string }>>([]);
  const [brands, setBrands] = useState<Array<{ id: number; name: string }>>([]);
  const [formats, setFormats] = useState<Array<{ id: number; label: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [fromShopId, setFromShopId] = useState("");
  const [toShopId, setToShopId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [formatId, setFormatId] = useState("");
  const [quantity, setQuantity] = useState("5");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSuperAdmin = role === "SUPER_ADMIN";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, refRes, trRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/referential", { cache: "no-store" }),
        fetch("/api/transfers", { cache: "no-store" }),
      ]);
      if (meRes.ok) setRole((await meRes.json()).user.role);
      if (refRes.ok) {
        const r = await refRes.json();
        setShops(r.shops ?? []);
        setBrands(r.brands ?? []);
        setFormats(r.formats ?? []);
      }
      if (trRes.ok) setTransfers((await trRes.json()).transfers ?? []);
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
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromShopId: Number(fromShopId),
          toShopId: Number(toShopId),
          brandId: Number(brandId),
          formatId: Number(formatId),
          quantity: Number(quantity),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Impossible de créer le transfert.");
        setSubmitting(false);
        return;
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecision(id: number, status: "APPROVED" | "REJECTED") {
    if (!confirm(status === "APPROVED" ? "Approuver et déplacer le stock ?" : "Rejeter ce transfert ?")) return;
    const res = await fetch(`/api/transfers/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error ?? "Action impossible.");
      return;
    }
    await loadData();
  }

  function handleExportPdf() {
    downloadPdf({
      title: "Rapport des Transferts Inter-Boutiques",
      subtitle: `${transfers.length} transfert(s)`,
      filename: `transferts_${new Date().toISOString().slice(0, 10)}.pdf`,
      headers: ["Date", "Source", "Destination", "Produit", "Quantité", "Statut"],
      rows: transfers.map((t) => [
        formatDateTime(t.createdAt),
        t.fromShop.name,
        t.toShop.name,
        `${t.brand.name} ${t.format.label}`,
        t.quantity,
        STATUS_META[t.status].label,
      ]),
      orientation: "landscape",
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Transferts inter-boutiques
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Déplacement de bouteilles pleines entre boutiques avec traçabilité complète.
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
              if (!fromShopId && shops[0]) setFromShopId(String(shops[0].id));
              if (!toShopId && shops[1]) setToShopId(String(shops[1].id));
              if (!brandId && brands[0]) setBrandId(String(brands[0].id));
              if (!formatId && formats[0]) setFormatId(String(formats[0].id));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nouveau transfert
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Source</th>
                <th className="px-5 py-3 font-semibold">Destination</th>
                <th className="px-5 py-3 font-semibold">Produit</th>
                <th className="px-5 py-3 font-semibold text-center">Qté</th>
                <th className="px-5 py-3 font-semibold">Statut</th>
                {isSuperAdmin && <th className="px-5 py-3 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                    Chargement...
                  </td>
                </tr>
              ) : (
                transfers.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 text-xs text-slate-500">{formatDateTime(t.createdAt)}</td>
                    <td className="px-5 py-3 font-medium text-slate-800">{t.fromShop.name}</td>
                    <td className="px-5 py-3 font-medium text-slate-800">{t.toShop.name}</td>
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      {t.brand.name} {t.format.label}
                    </td>
                    <td className="px-5 py-3 text-center font-bold text-sky-700">{t.quantity}</td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex rounded-lg px-2.5 py-0.5 text-xs font-semibold ${STATUS_META[t.status].cls}`}>
                        {STATUS_META[t.status].label}
                      </span>
                    </td>
                    {isSuperAdmin && (
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {t.status === "PENDING" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDecision(t.id, "APPROVED")}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approuver
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDecision(t.id, "REJECTED")}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-50 text-red-700 px-2.5 py-1 text-xs font-semibold cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                                Rejeter
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm("Supprimer ce transfert ?")) return;
                              await fetch(`/api/transfers/${t.id}`, { method: "DELETE" });
                              await loadData();
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Demander un transfert">
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Source</label>
              <select
                required
                value={fromShopId}
                onChange={(e) => setFromShopId(e.target.value)}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Destination</label>
              <select
                required
                value={toShopId}
                onChange={(e) => setToShopId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {shops
                  .filter((s) => String(s.id) !== fromShopId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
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
              Créer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
