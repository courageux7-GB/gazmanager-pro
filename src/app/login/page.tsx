"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Flame,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  Store,
  ClipboardCheck,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Identifiants invalides.");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Impossible de joindre le serveur.");
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("password");
    setError(null);
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/30">
            <Flame className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">GazManager Pro</p>
            <p className="text-xs text-slate-400">Distribution Multi-Boutiques de Gaz</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Pilotez ventes, stocks pleines/vides, dépenses et audits terrain.
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed">
            Plateforme centralisée pour la distribution de gaz domestique et d&apos;accessoires :
            reçus clients instantanés, traçabilité complète des mouvements, audits physiques
            avec alertes automatiques et rapports journaliers PDF.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-medium text-blue-300">Stocks Pleines & Vides</p>
              <p className="text-sm text-slate-200 mt-1">
                Seuils configurables et journal complet des mouvements.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-medium text-emerald-300">Audits & Reçus PDF</p>
              <p className="text-sm text-slate-200 mt-1">
                Contrôle des écarts terrain et rapports financiers instantanés.
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          GazManager Pro — Architecture Serverless Next.js + TiDB Cloud
        </p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center">
              <Flame className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">GazManager Pro</p>
              <p className="text-xs text-slate-500">Gestion Multi-Boutiques</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-7 sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Connexion</h2>
              <p className="text-sm text-slate-500 mt-1">
                Accédez à votre espace sécurisé selon votre rôle.
              </p>
            </div>

            {error && (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Adresse email
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@gazmanager.com"
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Mot de passe
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Votre mot de passe"
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                {loading ? "Connexion en cours..." : "Se connecter"}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-slate-100">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-3">
                Comptes de démonstration (mot de passe : password)
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => fillDemo("admin@gazmanager.com")}
                  className="w-full flex items-center gap-3 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 px-3 py-2 text-left transition-colors cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800">Super Administrateur</p>
                    <p className="text-[11px] text-slate-500">admin@gazmanager.com</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("manager@gazmanager.com")}
                  className="w-full flex items-center gap-3 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 px-3 py-2 text-left transition-colors cursor-pointer"
                >
                  <Store className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800">Manager Opérationnel</p>
                    <p className="text-[11px] text-slate-500">manager@gazmanager.com</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("superviseur@gazmanager.com")}
                  className="w-full flex items-center gap-3 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 px-3 py-2 text-left transition-colors cursor-pointer"
                >
                  <ClipboardCheck className="h-4 w-4 text-amber-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800">Superviseur Terrain (Audits)</p>
                    <p className="text-[11px] text-slate-500">superviseur@gazmanager.com</p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
