"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, Power } from "lucide-react";
import { formatCurrency } from "@/lib/format";

interface RefState {
  shops: Array<{
    id: number;
    name: string;
    location: string | null;
    phone: string | null;
    isActive: boolean;
  }>;
  brands: Array<{ id: number; name: string; isActive: boolean }>;
  formats: Array<{ id: number; label: string; weightKg: number; isActive: boolean }>;
  priceGrids: Array<{
    id: number;
    brandId: number;
    formatId: number;
    rechargePrice: number;
    newBottlePrice: number;
    costPrice: number;
    brand: { name: string };
    format: { label: string };
  }>;
  suppliers: Array<{ id: number; name: string; contact: string | null; address: string | null }>;
}

export default function SettingsPage() {
  const [tab, setTab] = useState<"shops" | "brands" | "formats" | "prices" | "suppliers">("shops");
  const [ref, setRef] = useState<RefState>({
    shops: [],
    brands: [],
    formats: [],
    priceGrids: [],
    suppliers: [],
  });

  // Mini-formulaires par onglet
  const [shopName, setShopName] = useState("");
  const [shopLoc, setShopLoc] = useState("");
  const [shopPhone, setShopPhone] = useState("");

  const [brandName, setBrandName] = useState("");
  const [formatLabel, setFormatLabel] = useState("");
  const [formatWeight, setFormatWeight] = useState("");

  const [gridBrandId, setGridBrandId] = useState("");
  const [gridFormatId, setGridFormatId] = useState("");
  const [rechargePrice, setRechargePrice] = useState("");
  const [newBottlePrice, setNewBottlePrice] = useState("");
  const [costPrice, setCostPrice] = useState("");

  const [supName, setSupName] = useState("");
  const [supContact, setSupContact] = useState("");
  const [supAddress, setSupAddress] = useState("");

  const loadData = useCallback(async () => {
    const res = await fetch("/api/referential", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setRef(d);
      if (!gridBrandId && d.brands?.[0]) setGridBrandId(String(d.brands[0].id));
      if (!gridFormatId && d.formats?.[0]) setGridFormatId(String(d.formats[0].id));
    }
  }, [gridBrandId, gridFormatId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Paramétrage Réseau (Référentiel)
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Gestion globale des boutiques, marques de gaz, formats, grilles tarifaires et fournisseurs.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-200/70 p-1 w-fit">
        {[
          { key: "shops", label: `Boutiques (${ref.shops.length})` },
          { key: "brands", label: `Marques (${ref.brands.length})` },
          { key: "formats", label: `Formats (${ref.formats.length})` },
          { key: "prices", label: `Grilles Tarifaires (${ref.priceGrids.length})` },
          { key: "suppliers", label: `Fournisseurs (${ref.suppliers.length})` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as typeof tab)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === item.key ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* BOUTIQUES */}
      {tab === "shops" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/shops", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: shopName, location: shopLoc, phone: shopPhone, isActive: true }),
              });
              setShopName("");
              setShopLoc("");
              setShopPhone("");
              await loadData();
            }}
            className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <input
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Nom de la boutique"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={shopLoc}
              onChange={(e) => setShopLoc(e.target.value)}
              placeholder="Adresse / Quartier"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={shopPhone}
              onChange={(e) => setShopPhone(e.target.value)}
              placeholder="Téléphone"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Ajouter boutique
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-5 py-3">Nom</th>
                  <th className="px-5 py-3">Localisation</th>
                  <th className="px-5 py-3">Téléphone</th>
                  <th className="px-5 py-3">Statut</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ref.shops.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3 font-semibold">{s.name}</td>
                    <td className="px-5 py-3 text-slate-600">{s.location || "-"}</td>
                    <td className="px-5 py-3 text-slate-600">{s.phone || "-"}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-semibold ${
                          s.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {s.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/shops/${s.id}`, {
                            method: "PUT",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              name: s.name,
                              location: s.location,
                              phone: s.phone,
                              isActive: !s.isActive,
                            }),
                          });
                          await loadData();
                        }}
                        className="rounded-lg p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                        title="Activer / Désactiver"
                      >
                        <Power className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MARQUES */}
      {tab === "brands" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/brands", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: brandName, isActive: true }),
              });
              setBrandName("");
              await loadData();
            }}
            className="rounded-2xl bg-white border border-slate-200 p-4 flex gap-3 max-w-md"
          >
            <input
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Ex: Oryx, Benin Petro, Total..."
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden max-w-xl">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-5 py-3">Marque</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ref.brands.map((b) => (
                  <tr key={b.id}>
                    <td className="px-5 py-3 font-semibold">{b.name}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm(`Supprimer la marque ${b.name} ?`)) return;
                          await fetch(`/api/brands/${b.id}`, { method: "DELETE" });
                          await loadData();
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FORMATS */}
      {tab === "formats" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/formats", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ label: formatLabel, weightKg: Number(formatWeight), isActive: true }),
              });
              setFormatLabel("");
              setFormatWeight("");
              await loadData();
            }}
            className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl"
          >
            <input
              required
              value={formatLabel}
              onChange={(e) => setFormatLabel(e.target.value)}
              placeholder="Libellé (ex: 38 kg)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              type="number"
              step="0.5"
              value={formatWeight}
              onChange={(e) => setFormatWeight(e.target.value)}
              placeholder="Poids en kg"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Ajouter format
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden max-w-xl">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-5 py-3">Format</th>
                  <th className="px-5 py-3">Poids</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ref.formats.map((f) => (
                  <tr key={f.id}>
                    <td className="px-5 py-3 font-semibold">{f.label}</td>
                    <td className="px-5 py-3 text-slate-600">{f.weightKg} kg</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm(`Supprimer le format ${f.label} ?`)) return;
                          await fetch(`/api/formats/${f.id}`, { method: "DELETE" });
                          await loadData();
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* GRILLES TARIFAIRES */}
      {tab === "prices" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/price-grids", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  brandId: Number(gridBrandId),
                  formatId: Number(gridFormatId),
                  rechargePrice: Number(rechargePrice),
                  newBottlePrice: Number(newBottlePrice),
                  costPrice: Number(costPrice || 0),
                }),
              });
              setRechargePrice("");
              setNewBottlePrice("");
              setCostPrice("");
              await loadData();
            }}
            className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-6 gap-3"
          >
            <select
              value={gridBrandId}
              onChange={(e) => setGridBrandId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {ref.brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={gridFormatId}
              onChange={(e) => setGridFormatId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {ref.formats.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <input
              required
              type="number"
              value={rechargePrice}
              onChange={(e) => setRechargePrice(e.target.value)}
              placeholder="Prix recharge"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              type="number"
              value={newBottlePrice}
              onChange={(e) => setNewBottlePrice(e.target.value)}
              placeholder="Prix nouv. bout."
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
              placeholder="Prix revient"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Enregistrer tarif
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-5 py-3">Marque</th>
                  <th className="px-5 py-3">Format</th>
                  <th className="px-5 py-3 text-right">Recharge</th>
                  <th className="px-5 py-3 text-right">Nouvelle bouteille</th>
                  <th className="px-5 py-3 text-right">Prix revient</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ref.priceGrids.map((g) => (
                  <tr key={g.id}>
                    <td className="px-5 py-3 font-semibold">{g.brand.name}</td>
                    <td className="px-5 py-3">{g.format.label}</td>
                    <td className="px-5 py-3 text-right font-bold">{formatCurrency(g.rechargePrice)}</td>
                    <td className="px-5 py-3 text-right font-bold">{formatCurrency(g.newBottlePrice)}</td>
                    <td className="px-5 py-3 text-right text-slate-600">{formatCurrency(g.costPrice)}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/price-grids/${g.id}`, { method: "DELETE" });
                          await loadData();
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FOURNISSEURS */}
      {tab === "suppliers" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/suppliers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: supName, contact: supContact, address: supAddress }),
              });
              setSupName("");
              setSupContact("");
              setSupAddress("");
              await loadData();
            }}
            className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <input
              required
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="Nom fournisseur"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={supContact}
              onChange={(e) => setSupContact(e.target.value)}
              placeholder="Contact"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={supAddress}
              onChange={(e) => setSupAddress(e.target.value)}
              placeholder="Adresse"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Ajouter fournisseur
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-5 py-3">Nom</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3">Adresse</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ref.suppliers.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3 font-semibold">{s.name}</td>
                    <td className="px-5 py-3 text-slate-600">{s.contact || "-"}</td>
                    <td className="px-5 py-3 text-slate-600">{s.address || "-"}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/suppliers/${s.id}`, { method: "DELETE" });
                          await loadData();
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
