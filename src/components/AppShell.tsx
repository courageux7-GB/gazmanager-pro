"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Boxes,
  ArrowLeftRight,
  Truck,
  Package,
  Banknote,
  Receipt,
  ClipboardCheck,
  Settings,
  Users,
  Bell,
  LogOut,
  Menu,
  X,
  Flame,
  CheckCheck,
  ShieldCheck,
  Store,
} from "lucide-react";
import type { Role } from "@prisma/client";
import type { AuthenticatedUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  readAt: string | null;
  createdAt: string;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
  showStockBadge?: boolean;
}

const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Pilotage",
    items: [
      {
        href: "/dashboard",
        label: "Tableau de bord",
        icon: LayoutDashboard,
        roles: ["SUPER_ADMIN", "MANAGER", "SUPERVISOR"],
      },
    ],
  },
  {
    label: "Commercial",
    items: [
      { href: "/sales", label: "Ventes de Gaz", icon: Banknote, roles: ["SUPER_ADMIN", "MANAGER"] },
      { href: "/accessories", label: "Accessoires", icon: Package, roles: ["SUPER_ADMIN", "MANAGER"] },
      { href: "/purchases", label: "Approvisionnements", icon: Truck, roles: ["SUPER_ADMIN", "MANAGER"] },
      { href: "/expenses", label: "Dépenses", icon: Receipt, roles: ["SUPER_ADMIN", "MANAGER"] },
    ],
  },
  {
    label: "Stocks & Contrôle",
    items: [
      {
        href: "/stocks",
        label: "Stocks & Mouvements",
        icon: Boxes,
        roles: ["SUPER_ADMIN", "MANAGER", "SUPERVISOR"],
        showStockBadge: true,
      },
      {
        href: "/transfers",
        label: "Transferts",
        icon: ArrowLeftRight,
        roles: ["SUPER_ADMIN", "MANAGER"],
      },
      {
        href: "/audits",
        label: "Audits Physiques",
        icon: ClipboardCheck,
        roles: ["SUPER_ADMIN", "SUPERVISOR"],
      },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/settings", label: "Paramétrage Réseau", icon: Settings, roles: ["SUPER_ADMIN"] },
      { href: "/users", label: "Utilisateurs", icon: Users, roles: ["SUPER_ADMIN"] },
    ],
  },
];

const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "Super Administrateur",
  MANAGER: "Manager",
  SUPERVISOR: "Superviseur Terrain",
};

export function AppShell({
  user,
  children,
}: {
  user: AuthenticatedUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);

  const loadIndicators = useCallback(async () => {
    try {
      const [notifRes, refRes] = await Promise.all([
        fetch("/api/notifications", { cache: "no-store" }),
        fetch("/api/referential", { cache: "no-store" }),
      ]);
      if (notifRes.ok) {
        const d = await notifRes.json();
        setNotifications(d.notifications ?? []);
        setUnreadCount(d.unreadCount ?? 0);
      }
      if (refRes.ok) {
        const r = await refRes.json();
        setLowStockCount(r.lowStockCount ?? 0);
      }
    } catch {
      // Silencieux
    }
  }, []);

  useEffect(() => {
    loadIndicators();
  }, [loadIndicators, pathname]);

  async function markAllRead() {
    await fetch("/api/notifications", { method: "PATCH" });
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() }))
    );
    setUnreadCount(0);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const SidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm">
            <Flame className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">GazManager Pro</p>
            <p className="text-[11px] text-slate-400">Multi-Boutiques</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          aria-label="Fermer le menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visible = group.items.filter((i) => i.roles.includes(user.role));
          if (visible.length === 0) return null;
          return (
            <div key={group.label}>
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </p>
              <ul className="space-y-1">
                {visible.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "bg-blue-600 text-white shadow-sm"
                            : "text-slate-300 hover:bg-slate-800 hover:text-white"
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.showStockBadge && lowStockCount > 0 && (
                          <span className="shrink-0 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-[10px] font-bold text-white">
                            {lowStockCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <div className="rounded-xl bg-slate-800/80 p-3 mb-3">
          <div className="flex items-center gap-2">
            {user.role === "SUPER_ADMIN" ? (
              <ShieldCheck className="h-4 w-4 text-blue-400 shrink-0" />
            ) : user.role === "SUPERVISOR" ? (
              <ClipboardCheck className="h-4 w-4 text-amber-400 shrink-0" />
            ) : (
              <Store className="h-4 w-4 text-emerald-400 shrink-0" />
            )}
            <p className="text-xs font-semibold text-white truncate">{user.name}</p>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 truncate">
            {ROLE_LABEL[user.role]}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-700 hover:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Déconnexion
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-slate-900/50 backdrop-blur-[1px]"
          onClick={() => setSidebarOpen(false)}
        >
          <div
            className="w-64 max-w-[82vw] h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {SidebarContent}
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Ouvrir le menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                GazManager Pro — Réseau Multi-Boutiques
              </p>
              <p className="text-xs text-slate-500 hidden sm:block">
                Connecté en tant que {ROLE_LABEL[user.role]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-xl border border-slate-200 bg-white hover:bg-slate-50 p-2 text-slate-600 transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-red-600 text-[10px] font-bold text-white flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">
                      Notifications ({unreadCount})
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Tout lire
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-8 text-center text-xs text-slate-500">
                        Aucune notification.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 text-xs ${n.readAt ? "bg-white" : "bg-blue-50/50"}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">{n.title}</span>
                            <span className="text-[11px] text-slate-400 shrink-0">
                              {formatDateTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  user.role === "SUPER_ADMIN"
                    ? "bg-blue-600"
                    : user.role === "SUPERVISOR"
                      ? "bg-amber-500"
                      : "bg-emerald-600"
                }`}
              />
              <span className="text-xs font-medium text-slate-700">{user.name}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
