"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Pencil, Trash2, ShoppingBag, Printer } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { downloadReceiptPdf } from "@/lib/exports";

interface Accessory {
  id: number;
  name: string;
  category: string;
  price: number;
  costPrice: number | null;
  stockQuantity: number;
  alertThreshold: number;
  isActive: boolean;
}

interface AccessorySale {
  id: number;
  receiptNumber: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  customerName: string | null;
  createdAt: string;
  shop: { id: number; name: string };
  accessory: { id: number; name: string; category: string };
  user: { id: number; name: string };
}

export default function AccessoriesPage() {
  const [tab, setTab] = useState<"catalog" | "sales">("catalog");
  const [role, setRole] = useState<string | null>(null);
  const [accessories, setAccessories] = useState<Accessory[]>([]);
  const [sales, setSales] = useState<AccessorySale[]>([]);
  const [shops, setShops] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  // Modale catalogue
  const [catOpen, setCatOpen] = useState(false);
  const [editing, setEditing] = useState<Accessory | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Accessoire");
  const [price, setPrice] = useState("");
  const [costPrice, setCostPrice] = useState("0");
  const [stockQty, setStockQty] = useState("10");
  const [threshold, setThreshold] = useState("5");

  // Modale vente accessoire
  const [saleOpen, setSaleOpen] = useState(false);
  const [saleShopId, setSaleShopId] = useState("");
  const [saleAccId, setSaleAccId] = useState("");
  const [saleQty, setSaleQty] = useState("1");
  const [saleCustomer, setSaleCustomer] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSuperAdmin = role === "SUPER_ADMIN";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, accRes, salesRes, shopRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/accessories", { cache: "no-store" }),
        fetch("/api/accessory-sales", { cache: "no-store" }),
        fetch("/api/shops", { cache: "no-store" }),
      ]);
      if (meRes.ok) setRole((await meRes.json()).user.role);
      if (accRes.ok) setAccessories((await accRes.json()).accessories ?? []);
      if (salesRes.ok) setSales((await salesRes.json()).sales ?? []);
      if (shopRes.ok) setShops((await shopRes.json()).shops ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openReceipt(s: AccessorySale) {
    downloadReceiptPdf({
      receiptNumber: s.receiptNumber,
      date: s.createdAt,
      shopName: s.shop.name,
      sellerName: s.user.name,
      customerName: s.customerName,
      itemLabel: s.accessory.name,
      typeLabel: s.accessory.category,
      quantity: s.quantity,
      unitPrice: s.unitPrice,
      totalPrice: s.totalPrice,
    });
  }

  async function saveAccessory(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const url = editing ? `/api/accessories/${editing.id}` : "/api/accessories";
      const method = editing ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          price: Number(price),
          costPrice: Number(costPrice || 0),
          stockQuantity: Number(stockQty),
          alertThreshold: Number(threshold),
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erreur d'enregistrement.");
        setSubmitting(false);
        return;
      }
      setCatOpen(false);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function createSale(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/accessory-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: Number(saleShopId),
          accessoryId: Number(saleAccId),
          quantity: Number(saleQty),
          customerName: saleCustomer,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Impossible d'enregistrer la vente.");
        setSubmitting(false);
        return;
      }
      setSaleOpen(false);
      setSaleQty("1");
      setSaleCustomer("");
      setTab("sales");
      await loadData();
      if (data.sale) openReceipt(data.sale);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Accessoires</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Catalogue d&apos;accessoires (détendeurs, brûleurs, raccords, réchauds...) et ventes avec reçus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setEditing(null);
              setName("");
              setCategory("Accessoire");
              setPrice("");
              setCostPrice("0");
              setStockQty("10");
              setThreshold("5");
              setCatOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nouvel accessoire
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              if (!saleShopId && shops[0]) setSaleShopId(String(shops[0].id));
              if (!saleAccId && accessories[0]) setSaleAccId(String(accessories[0].id));
              setSaleOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
            Vendre un accessoire
          </button>
        </div>
      </div>

      {/* Onglets */}
      <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setTab("catalog")}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            tab === "catalog" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
          }`}
        >
          Catalogue ({accessories.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("sales")}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            tab === "sales" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
          }`}
        >
          Historique des ventes ({sales.length})
        </button>
      </div>

      {tab === "catalog" ? (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-semibold">Accessoire</th>
                  <th className="px-5 py-3 font-semibold">Catégorie</th>
                  <th className="px-5 py-3 font-semibold text-right">Prix vente</th>
                  <th className="px-5 py-3 font-semibold text-center">Stock actuel</th>
                  <th className="px-5 py-3 font-semibold text-center">Seuil alerte</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">
                      Chargement...
                    </td>
                  </tr>
                ) : (
                  accessories.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold text-slate-900">{a.name}</td>
                      <td className="px-5 py-3 text-slate-600">{a.category}</td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(a.price)}
                      </td>
                      <td className="px-5 py-3 text-center">
                        <span
                          className={`inline-flex rounded-lg px-2.5 py-0.5 text-xs font-bold ${
                            a.stockQuantity <= a.alertThreshold
                              ? "bg-red-50 text-red-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {a.stockQuantity}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-center text-slate-500">{a.alertThreshold}</td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(a);
                              setName(a.name);
                              setCategory(a.category);
                              setPrice(String(a.price));
                              setCostPrice(String(a.costPrice ?? 0));
                              setStockQty(String(a.stockQuantity));
                              setThreshold(String(a.alertThreshold));
                              setError(null);
                              setCatOpen(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm(`Supprimer ${a.name} ?`)) return;
                                await fetch(`/api/accessories/${a.id}`, { method: "DELETE" });
                                await loadData();
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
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
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-semibold">Reçu</th>
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">Boutique</th>
                  <th className="px-5 py-3 font-semibold">Accessoire</th>
                  <th className="px-5 py-3 font-semibold text-center">Qté</th>
                  <th className="px-5 py-3 font-semibold text-right">Total</th>
                  <th className="px-5 py-3 font-semibold text-right">Reçu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-500">
                      Aucune vente d&apos;accessoire enregistrée.
                    </td>
                  </tr>
                ) : (
                  sales.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-700">
                        {s.receiptNumber}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">
                        {formatDateTime(s.createdAt)}
                      </td>
                      <td className="px-5 py-3 text-slate-700">{s.shop.name}</td>
                      <td className="px-5 py-3 font-medium text-slate-900">{s.accessory.name}</td>
                      <td className="px-5 py-3 text-center font-semibold">{s.quantity}</td>
                      <td className="px-5 py-3 text-right font-bold text-slate-900">
                        {formatCurrency(s.totalPrice)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openReceipt(s)}
                            className="rounded-lg p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                            title="Reçu PDF"
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm("Annuler cette vente et restaurer le stock ?")) return;
                                await fetch(`/api/accessory-sales/${s.id}`, { method: "DELETE" });
                                await loadData();
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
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
      )}

      {/* Modale Catalogue */}
      <Modal
        open={catOpen}
        onClose={() => setCatOpen(false)}
        title={editing ? "Modifier l'accessoire" : "Ajouter un accessoire"}
      >
        <form onSubmit={saveAccessory} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nom</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Détendeur"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Catégorie</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Prix vente (FCFA)
              </label>
              <input
                type="number"
                required
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Prix revient</label>
              <input
                type="number"
                min={0}
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Stock</label>
              <input
                type="number"
                required
                min={0}
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Seuil alerte</label>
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
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCatOpen(false)}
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

      {/* Modale Vente Accessoire */}
      <Modal
        open={saleOpen}
        onClose={() => setSaleOpen(false)}
        title="Enregistrer une vente d'accessoire"
        description="Le stock sera déduit et le reçu PDF généré immédiatement."
      >
        <form onSubmit={createSale} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Boutique</label>
            <select
              required
              value={saleShopId}
              onChange={(e) => setSaleShopId(e.target.value)}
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
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Accessoire</label>
            <select
              required
              value={saleAccId}
              onChange={(e) => setSaleAccId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {accessories.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {formatCurrency(a.price)} (Stock : {a.stockQuantity})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Quantité</label>
              <input
                type="number"
                required
                min={1}
                value={saleQty}
                onChange={(e) => setSaleQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Client (optionnel)
              </label>
              <input
                type="text"
                value={saleCustomer}
                onChange={(e) => setSaleCustomer(e.target.value)}
                placeholder="Client comptoir"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSaleOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Valider & Générer le reçu
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
