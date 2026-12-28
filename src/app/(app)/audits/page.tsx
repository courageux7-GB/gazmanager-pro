"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, FileDown, Printer } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { formatDateTime } from "@/lib/format";
import { downloadPdf, downloadSingleAuditPdf } from "@/lib/exports";

interface AuditRecord {
  id: number;
  theoreticalFull: number;
  theoreticalEmpty: number;
  physicalFull: number;
  physicalEmpty: number;
  fullDiscrepancy: number;
  emptyDiscrepancy: number;
  notes: string | null;
  createdAt: string;
  shop: { id: number; name: string };
  brand: { id: number; name: string };
  format: { id: number; label: string };
  user: { id: number; name: string };
}

export default function AuditsPage() {
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [shops, setShops] = useState<Array<{ id: number; name: string }>>([]);
  const [brands, setBrands] = useState<Array<{ id: number; name: string }>>([]);
  const [formats, setFormats] = useState<Array<{ id: number; label: string }>>([]);
  const [shopFilter, setShopFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [shopId, setShopId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [formatId, setFormatId] = useState("");
  const [physicalFull, setPhysicalFull] = useState("0");
  const [physicalEmpty, setPhysicalEmpty] = useState("0");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = shopFilter ? `?shopId=${shopFilter}` : "";
      const [refRes, audRes] = await Promise.all([
        fetch("/api/referential", { cache: "no-store" }),
        fetch(`/api/audits${qs}`, { cache: "no-store" }),
      ]);
      if (refRes.ok) {
        const r = await refRes.json();
        setShops(r.shops ?? []);
        setBrands(r.brands ?? []);
        setFormats(r.formats ?? []);
      }
      if (audRes.ok) setAudits((await audRes.json()).audits ?? []);
    } finally {
      setLoading(false);
    }
  }, [shopFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/audits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: Number(shopId),
          brandId: Number(brandId),
          formatId: Number(formatId),
          physicalFull: Number(physicalFull),
          physicalEmpty: Number(physicalEmpty),
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Impossible d'enregistrer l'audit.");
        setSubmitting(false);
        return;
      }
      setModalOpen(false);
      setNotes("");
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  function handleExportHistoryPdf() {
    downloadPdf({
      title: "Historique des Audits Physiques",
      subtitle: `${audits.length} audit(s)`,
      filename: `historique_audits_${new Date().toISOString().slice(0, 10)}.pdf`,
      headers: [
        "Date",
        "Boutique",
        "Produit",
        "Théo. Pl.",
        "Phys. Pl.",
        "Écart Pl.",
        "Théo. Vides",
        "Phys. Vides",
        "Écart Vides",
        "Superviseur",
      ],
      rows: audits.map((a) => [
        formatDateTime(a.createdAt),
        a.shop.name,
        `${a.brand.name} ${a.format.label}`,
        a.theoreticalFull,
        a.physicalFull,
        a.fullDiscrepancy > 0 ? `+${a.fullDiscrepancy}` : a.fullDiscrepancy,
        a.theoreticalEmpty,
        a.physicalEmpty,
        a.emptyDiscrepancy > 0 ? `+${a.emptyDiscrepancy}` : a.emptyDiscrepancy,
        a.user.name,
      ]),
      orientation: "landscape",
      accentColor: [217, 119, 6],
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Audits Physiques</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Comptage terrain (bouteilles pleines & vides), calcul des écarts et alerte automatique aux Super Admins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportHistoryPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <FileDown className="h-4 w-4 text-red-600" />
            Historique PDF (Paysage)
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              if (!shopId && shops[0]) setShopId(String(shops[0].id));
              if (!brandId && brands[0]) setBrandId(String(brands[0].id));
              if (!formatId && formats[0]) setFormatId(String(formats[0].id));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nouvel audit physique
          </button>
        </div>
      </div>

      <div>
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

      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Boutique</th>
                <th className="px-4 py-3 font-semibold">Produit</th>
                <th className="px-4 py-3 font-semibold text-center">Pleines (Théo / Phys)</th>
                <th className="px-4 py-3 font-semibold text-center">Écart Pl.</th>
                <th className="px-4 py-3 font-semibold text-center">Vides (Théo / Phys)</th>
                <th className="px-4 py-3 font-semibold text-center">Écart Vides</th>
                <th className="px-4 py-3 font-semibold">Superviseur</th>
                <th className="px-4 py-3 font-semibold text-right">Fiche PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-xs text-slate-500">
                    Chargement...
                  </td>
                </tr>
              ) : audits.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-xs text-slate-500">
                    Aucun audit physique enregistré.
                  </td>
                </tr>
              ) : (
                audits.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(a.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{a.shop.name}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {a.brand.name} {a.format.label}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-700">
                      {a.theoreticalFull} / <strong>{a.physicalFull}</strong>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-bold ${
                          a.fullDiscrepancy === 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {a.fullDiscrepancy > 0 ? `+${a.fullDiscrepancy}` : a.fullDiscrepancy}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-slate-700">
                      {a.theoreticalEmpty} / <strong>{a.physicalEmpty}</strong>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-bold ${
                          a.emptyDiscrepancy === 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {a.emptyDiscrepancy > 0 ? `+${a.emptyDiscrepancy}` : a.emptyDiscrepancy}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{a.user.name}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          downloadSingleAuditPdf({
                            id: a.id,
                            date: a.createdAt,
                            shopName: a.shop.name,
                            brandName: a.brand.name,
                            formatLabel: a.format.label,
                            auditorName: a.user.name,
                            theoreticalFull: a.theoreticalFull,
                            physicalFull: a.physicalFull,
                            fullDiscrepancy: a.fullDiscrepancy,
                            theoreticalEmpty: a.theoreticalEmpty,
                            physicalEmpty: a.physicalEmpty,
                            emptyDiscrepancy: a.emptyDiscrepancy,
                            notes: a.notes,
                          })
                        }
                        className="rounded-lg p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                        title="Télécharger la fiche d'audit (Portrait)"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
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
        title="Saisir un comptage physique"
        description="Les écarts face au stock théorique seront calculés automatiquement et notifiés aux Super Administrateurs."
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Bouteilles pleines comptées
              </label>
              <input
                type="number"
                required
                min={0}
                value={physicalFull}
                onChange={(e) => setPhysicalFull(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Bouteilles vides comptées
              </label>
              <input
                type="number"
                required
                min={0}
                value={physicalEmpty}
                onChange={(e) => setPhysicalEmpty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Observations terrain (optionnel)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Détails éventuels sur les écarts constatés..."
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
              Enregistrer l&apos;audit
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
