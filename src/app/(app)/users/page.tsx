"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { formatDate } from "@/lib/format";

type RoleType = "SUPER_ADMIN" | "MANAGER" | "SUPERVISOR";

interface UserRecord {
  id: number;
  name: string;
  email: string;
  role: RoleType;
  shopId: number | null;
  shop: { id: number; name: string } | null;
  createdAt: string;
}

const ROLE_BADGE: Record<RoleType, { label: string; cls: string }> = {
  SUPER_ADMIN: { label: "Super Admin", cls: "bg-red-50 text-red-700" },
  MANAGER: { label: "Manager", cls: "bg-blue-50 text-blue-700" },
  SUPERVISOR: { label: "Superviseur", cls: "bg-amber-50 text-amber-700" },
};

export default function UsersPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [shops, setShops] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserRecord | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RoleType>("MANAGER");
  const [shopId, setShopId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [userRes, shopRes] = await Promise.all([
        fetch("/api/users", { cache: "no-store" }),
        fetch("/api/shops", { cache: "no-store" }),
      ]);
      if (userRes.ok) setUsers((await userRes.json()).users ?? []);
      if (shopRes.ok) setShops((await shopRes.json()).shops ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const url = editing ? `/api/users/${editing.id}` : "/api/users";
      const method = editing ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password: password || undefined,
          role,
          shopId: role === "MANAGER" && shopId ? Number(shopId) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erreur d'enregistrement.");
        setSubmitting(false);
        return;
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Utilisateurs</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Gestion des comptes Super Administrateur, Manager et Superviseur.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setError(null);
            setName("");
            setEmail("");
            setPassword("");
            setRole("MANAGER");
            setShopId("");
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nouvel utilisateur
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3 font-semibold">Nom</th>
                <th className="px-5 py-3 font-semibold">Email</th>
                <th className="px-5 py-3 font-semibold">Rôle</th>
                <th className="px-5 py-3 font-semibold">Boutique principale</th>
                <th className="px-5 py-3 font-semibold">Créé le</th>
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
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-semibold text-slate-900">{u.name}</td>
                    <td className="px-5 py-3 text-slate-600">{u.email}</td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex rounded-lg px-2.5 py-0.5 text-xs font-semibold ${ROLE_BADGE[u.role].cls}`}>
                        {ROLE_BADGE[u.role].label}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {u.shop?.name ?? "Réseau global"}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(u);
                            setError(null);
                            setName(u.name);
                            setEmail(u.email);
                            setPassword("");
                            setRole(u.role);
                            setShopId(u.shopId ? String(u.shopId) : "");
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`Supprimer ${u.name} ?`)) return;
                            const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
                            if (!res.ok) alert((await res.json()).error);
                            else await loadData();
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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
        title={editing ? "Modifier l'utilisateur" : "Nouvel utilisateur"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nom complet</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mot de passe {editing && "(laisser vide pour conserver)"}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Rôle</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as RoleType)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="SUPER_ADMIN">Super Administrateur</option>
                <option value="MANAGER">Manager</option>
                <option value="SUPERVISOR">Superviseur Terrain</option>
              </select>
            </div>
            {role === "MANAGER" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Boutique (optionnel)
                </label>
                <select
                  value={shopId}
                  onChange={(e) => setShopId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Réseau multi-boutiques</option>
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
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
