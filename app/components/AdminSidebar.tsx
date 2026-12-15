"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  PhoneOutgoing,
  Activity,
  MessageSquare,
  UserCog,
  GitBranch,
  BarChart3,
  History,
  Mic,
  LogOut,
  Briefcase,
  ShieldCheck,
  Menu,
  X,
  Grid,
} from "lucide-react";

const IVR_ITEMS = [
  { href: "/", label: "Voice AI & Exotel IVR", icon: Mic },
];

const ADMIN_ITEMS = [
  { href: "/admin", label: "Admin Overview", icon: LayoutDashboard },
  { href: "/admin/dtmf-flow", label: "DTMF Flow & Content", icon: Grid },
  { href: "/admin/contacts", label: "Customer Contacts", icon: Users },
  { href: "/admin/campaigns", label: "AI Outbound Campaigns", icon: PhoneOutgoing },
  { href: "/admin/monitoring", label: "AI Call Monitoring", icon: Activity },
  { href: "/admin/responses", label: "Customer Responses", icon: MessageSquare },
  { href: "/admin/executives", label: "Sales Executive Management", icon: UserCog },
  { href: "/admin/assignments", label: "Lead Assignment", icon: GitBranch },
  { href: "/admin/performance", label: "Sales Performance", icon: BarChart3 },
  { href: "/admin/history", label: "Complete Call History", icon: History },
];

export default function AdminSidebar({
  user: propUser,
}: {
  user?: { name: string; email: string; role: string } | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(propUser ?? null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (propUser !== undefined) {
      setUser(propUser);
      return;
    }
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d?.user) setUser(d.user);
      })
      .catch(() => {});
  }, [propUser]);

  const handleLogout = async () => {
    const prevRole = user?.role;
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push(prevRole === "executive" ? "/executive/login" : "/admin/login");
  };

  const renderLink = (item: { href: string; label: string; icon: any }) => {
    const Icon = item.icon;
    const active =
      item.href === "/"
        ? pathname === "/"
        : item.href === "/dashboard"
        ? pathname === "/dashboard" || pathname === "/admin"
        : pathname === item.href || pathname.startsWith(item.href + "/");

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileOpen(false)}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
          active
            ? "bg-blue-600/25 text-white border border-blue-500/50 shadow-md shadow-blue-950/40"
            : "text-blue-200/75 hover:text-white hover:bg-blue-950/40 border border-transparent"
        }`}
      >
        <Icon className={`w-4 h-4 shrink-0 ${active ? "text-sky-400" : "text-blue-400/70"}`} />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  return (
    <aside className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-blue-950/80 bg-black/95 lg:sticky lg:top-0 lg:h-screen flex flex-col justify-between z-30">
      <div className="p-4 flex flex-col gap-4 overflow-y-auto">
        {/* Brand + Mobile Toggle */}
        <div className="flex items-center justify-between gap-2 px-1 py-1">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 flex items-center justify-center shadow-lg shadow-blue-600/30 ring-1 ring-blue-400/40">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-white tracking-tight">JDS Voice AI</p>
              <p className="text-[11px] text-blue-300/70">IVR • Outbound • Sales</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-xl bg-blue-950/60 border border-blue-800/60 text-blue-200"
            aria-label="Toggle sidebar menu"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <div className={`${mobileOpen ? "flex" : "hidden"} lg:flex flex-col gap-4`}>
          <div className="flex flex-col gap-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-blue-400/70">
              Voice Agent & IVR
            </p>
            {IVR_ITEMS.map(renderLink)}
          </div>

          <div className="flex flex-col gap-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-blue-400/70">
              AI Outbound & Admin Panel
            </p>
            {ADMIN_ITEMS.map(renderLink)}
          </div>

          <div className="pt-3 border-t border-blue-950/80 flex flex-col gap-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-emerald-400/70">
              Sales Portal
            </p>
            <Link
              href="/executive/login"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                pathname === "/executive" || pathname === "/executive/login"
                  ? "bg-emerald-600/20 text-white border border-emerald-500/50"
                  : "text-emerald-300/80 hover:text-white hover:bg-emerald-950/30 border border-transparent"
              }`}
            >
              <Briefcase className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Sales Executive</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Logged-in Footer */}
      {user ? (
        <div className={`${mobileOpen ? "flex" : "hidden"} lg:flex p-4 border-t border-blue-950/80 bg-blue-950/10 items-center justify-between gap-2`}>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">{user.name}</p>
            <p className="text-[10px] text-blue-300/60 truncate">
              {user.role.toUpperCase()} • {user.email}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 rounded-xl bg-blue-950/60 hover:bg-red-950/60 text-blue-300 hover:text-red-300 border border-blue-900/60 transition-all"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className={`${mobileOpen ? "flex" : "hidden"} lg:flex flex-col gap-2 p-4 border-t border-blue-950/80 bg-blue-950/10`}>
          <Link
            href="/admin/login"
            className="w-full py-2 px-3 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/40 text-xs font-bold text-blue-100 text-center transition-all"
          >
            Admin Login
          </Link>
          <Link
            href="/executive/login"
            className="w-full py-2 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-xs font-bold text-emerald-200 text-center transition-all"
          >
            Sales Executive Login
          </Link>
        </div>
      )}
    </aside>
  );
}
