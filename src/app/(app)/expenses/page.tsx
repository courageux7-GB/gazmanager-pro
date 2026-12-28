"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, FileDown } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { formatCurrency, formatDate, toInputDate } from "@/lib/format";
import { downloadPdf } from "@/lib/exports";

interface Expense {
  id: number;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  shop: { id: number; name: string };
  user: { id: number; name: string };
}

const CATEGORIES = [
  "Transport & Livraison",
  "Électricité & Eau",
  "Loyer & Charges",
  "Entretien",
  "Salaires & Primes",
  "Autres dépenses",
];

export default function ExpensesPage() {
  const [role, setRole] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [shops, setShops] = useState<Array<{ id: number; name: string }>>([]);
  const [shopFilter, setShopFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [shopId, setShopId] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(toInputDate(new Date()));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (shopFilter) params.set("shopId", shopFilter);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      const [meRes, shopRes, expRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/shops", { cache: "no-store" }),
        fetch(`/api/expenses?${params.toString()}`, { cache: "no-store" }),
      ]);
      if (meRes.ok) setRole((await meRes.json()).user.role);
      if (shopRes.ok) setShops((await shopRes.json()).shops ?? []);
      if (expRes.ok) setExpenses((await expRes.json()).expenses ?? []);
    } finally {
      setLoading(false);
    }
  }, [shopFilter, fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: Number(shopId),
          category,
          description,
          amount: Number(amount),
          expenseDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Impossible d'enregistrer la dépense.");
        setSubmitting(false);
        return;
      }
      setModalOpen(false);
      setDescription("");
      setAmount("");
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  function handleExportPdf() {
    downloadPdf({
      title: "Rapport des Dépenses Opérationnelles",
      subtitle: `${expenses.length} dépense(s)`,
      filename: `depenses_${new Date().toISOString().slice(0, 10)}.pdf`,
      headers: ["Date", "Boutique", "Catégorie", "Description", "Saisi par", "Montant"],
      rows: expenses.map((e) => [
        formatDate(e.expenseDate),
        e.shop.name,
        e.category,
        e.description,
        e.user.name,
        formatCurrency(e.amount),
      ]),
      footerRow: ["", "", "", "", "TOTAL", formatCurrency(totalAmount)],
      accentColor: [220, 38, 38],
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dépenses</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Suivi catégorisé des charges par boutique (total affiché :{" "}
            <strong className="text-slate-800">{formatCurrency(totalAmount)}</strong>).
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
              if (!shopId && shops[0]) setShopId(String(shops[0].id));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nouvelle dépense
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={shopFilter}
          onChange={(e) => setShopFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="">Toutes les boutiques</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        />
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Boutique</th>
                <th className="px-5 py-3 font-semibold">Catégorie</th>
                <th className="px-5 py-3 font-semibold">Description</th>
                <th className="px-5 py-3 font-semibold text-right">Montant</th>
                {role === "SUPER_ADMIN" && <th className="px-5 py-3 font-semibold text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    Chargement...
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                    Aucune dépense enregistrée.
                  </td>
                </tr>
              ) : (
                expenses.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 text-xs text-slate-500">{formatDate(e.expenseDate)}</td>
                    <td className="px-5 py-3 font-medium text-slate-800">{e.shop.name}</td>
                    <td className="px-5 py-3">
                      <span className="inline-flex rounded-lg bg-slate-100 text-slate-700 px-2 py-0.5 text-xs font-medium">
                        {e.category}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-700">{e.description}</td>
                    <td className="px-5 py-3 text-right font-bold text-red-700">
                      {formatCurrency(e.amount)}
                    </td>
                    {role === "SUPER_ADMIN" && (
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm("Supprimer cette dépense ?")) return;
                            await fetch(`/api/expenses/${e.id}`, { method: "DELETE" });
                            await loadData();
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Enregistrer une dépense">
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Catégorie</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Description</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Carburant livraison"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Montant (FCFA)
              </label>
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Date</label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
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
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
