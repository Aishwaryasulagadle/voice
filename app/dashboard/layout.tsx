import Link from "next/link";
import { LayoutDashboard, Mic, ShieldCheck, Briefcase } from "lucide-react";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-black text-blue-50 bg-grid-pattern flex flex-col">
      <header className="border-b border-blue-950/80 bg-black/95 px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-sky-400 flex items-center justify-center">
              <LayoutDashboard className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-white">JDS Voice Dashboard</p>
              <p className="text-[11px] text-blue-300/70">Live Overview</p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="px-3 py-2 rounded-xl bg-blue-950/60 hover:bg-blue-900/60 border border-blue-800/60 text-xs font-semibold text-blue-200 inline-flex items-center gap-1.5"
            >
              <Mic className="w-3.5 h-3.5 text-sky-400" />
              <span>IVR Studio</span>
            </Link>
            <Link
              href="/admin/login"
              className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Panel</span>
            </Link>
            <Link
              href="/executive/login"
              className="px-3 py-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-600/40 text-xs font-bold text-emerald-200 inline-flex items-center gap-1.5"
            >
              <Briefcase className="w-3.5 h-3.5 text-emerald-400" />
              <span>Sales Executive</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
