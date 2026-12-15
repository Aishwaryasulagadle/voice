import Link from "next/link";
import VoiceAgent from "@/app/components/VoiceAgent";
import ExotelIvrPanel from "@/app/components/ExotelIvrPanel";
import {
  Sparkles,
  Mic,
  Database,
  Globe2,
  CalendarCheck,
  ShieldCheck,
  PhoneOutgoing,
  Briefcase,
  LayoutDashboard,
} from "lucide-react";

export default function Home() {
  return (
    <main className="relative min-h-screen flex flex-col items-center justify-between p-4 sm:p-6 md:p-10 overflow-hidden bg-black text-blue-50 selection:bg-blue-600/40 selection:text-white bg-grid-pattern">
      {/* High-Tech Electric Blue Ambient Backdrops */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1100px] h-[500px] bg-gradient-to-b from-blue-600/20 via-blue-900/10 to-transparent blur-[120px] pointer-events-none rounded-full" />
      <div className="absolute top-1/4 -right-20 w-[550px] h-[550px] bg-blue-700/15 blur-[140px] pointer-events-none rounded-full" />
      <div className="absolute bottom-10 -left-20 w-[600px] h-[600px] bg-blue-950/40 blur-[140px] pointer-events-none rounded-full" />

      {/* Header Navigation Bar */}
      <header className="w-full max-w-7xl flex items-center justify-between py-4 px-2 relative z-10 border-b border-blue-950/80 mb-6 sm:mb-8">
        <div className="flex items-center space-x-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 flex items-center justify-center text-black font-bold shadow-lg shadow-blue-600/30 ring-1 ring-blue-400/50">
            <Mic className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-white via-blue-100 to-blue-300 bg-clip-text text-transparent">
                Voice AI Receptionist
              </span>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-950/90 text-blue-300 border border-blue-600/40 shadow-sm shadow-blue-950">
                Neon DB Active
              </span>
            </div>
            <p className="text-xs text-blue-300/70">
              Multilingual Voice AI Receptionist & Automated Lead/Appointment Engine
            </p>
          </div>
        </div>

        {/* Header Telemetry Badges & Portal Links */}
        <div className="flex items-center space-x-2.5">
          <div className="hidden xl:flex items-center space-x-2 text-xs text-blue-200 bg-black/80 px-3.5 py-1.5 rounded-full border border-blue-900/80 shadow-md shadow-blue-950/50 backdrop-blur-md">
            <Database className="w-3.5 h-3.5 text-blue-400" />
            <span>PostgreSQL CRM</span>
            <span className="h-2 w-2 rounded-full bg-blue-400 animate-ping ml-1" />
          </div>
          <div className="hidden lg:flex items-center space-x-2 text-xs text-blue-200 bg-black/80 px-3.5 py-1.5 rounded-full border border-blue-900/80 shadow-md shadow-blue-950/50 backdrop-blur-md">
            <Globe2 className="w-3.5 h-3.5 text-sky-400" />
            <span>Marathi • Hindi • English</span>
          </div>
          <Link
            href="/dashboard"
            className="flex items-center space-x-1.5 text-xs font-bold text-blue-100 bg-blue-950/80 hover:bg-blue-900/80 border border-blue-700/50 px-3.5 py-2 rounded-xl transition-all"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-sky-400" />
            <span>Dashboard</span>
          </Link>
          <Link
            href="/admin/login"
            className="flex items-center space-x-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 px-3.5 py-2 rounded-xl shadow-lg shadow-blue-950/60 transition-all"
          >
            <PhoneOutgoing className="w-3.5 h-3.5" />
            <span>Admin Panel</span>
          </Link>
          <Link
            href="/executive/login"
            className="flex items-center space-x-1.5 text-xs font-bold text-emerald-200 bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-600/40 px-3.5 py-2 rounded-xl transition-all"
          >
            <Briefcase className="w-3.5 h-3.5 text-emerald-400" />
            <span>Sales Executive</span>
          </Link>
        </div>
      </header>

      {/* Main Container */}
      <div className="w-full max-w-7xl mx-auto flex flex-col relative z-10 my-2">
        {/* Hero Banner text */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-950/60 border border-blue-500/30 text-xs font-semibold text-blue-300 mb-4 shadow-xl shadow-blue-950/40 backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5 text-blue-400 animate-spin" />
            <span>Multilingual Speech • Zero-Latency Voice Pipeline • Neon DB Sync</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight bg-gradient-to-b from-white via-blue-100 to-blue-400 bg-clip-text text-transparent max-w-4xl leading-[1.15] mb-3">
            Company AI Voice Receptionist
          </h1>

          <p className="text-sm sm:text-base text-blue-200/70 max-w-2xl leading-relaxed">
            Speak naturally in <b className="text-blue-200">Marathi, Hindi, or English</b>. The AI responds strictly from your knowledge base and captures caller appointments directly into <b className="text-blue-300">Neon PostgreSQL</b>.
          </p>
        </div>

        {/* Exotel Live Phone IVR & Stream Setup Card */}
        <div className="w-full mb-6">
          <ExotelIvrPanel />
        </div>

        {/* Master Voice Studio Component (Dual Column Grid) */}
        <div className="w-full">
          <VoiceAgent />
        </div>
      </div>

      {/* Feature Guarantee Bar */}
      <div className="w-full max-w-7xl mx-auto mt-12 flex flex-wrap items-center justify-around gap-4 text-xs text-blue-300/70 relative z-10 border-t border-blue-950/80 pt-6">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-400" />
          <span>Neon Serverless PostgreSQL</span>
        </div>
        <div className="flex items-center gap-2">
          <CalendarCheck className="w-4 h-4 text-sky-400" />
          <span>Automated Appointment Booking</span>
        </div>
        <div className="flex items-center gap-2">
          <Globe2 className="w-4 h-4 text-blue-400" />
          <span>Native Indian Accents & Languages</span>
        </div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-sky-400" />
          <span>Strict Company Knowledge Guardrails</span>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full max-w-7xl py-6 mt-8 border-t border-blue-950/80 flex flex-col sm:flex-row items-center justify-between text-xs text-blue-400/60 relative z-10 gap-4">
        <p>© 2026 Voice AI Studio. Deep Blue & Obsidian UI.</p>
        <div className="flex items-center space-x-4 text-blue-300/80 font-mono text-[11px]">
          <span>Fast Voice STT & TTS Pipeline</span>
        </div>
      </footer>
    </main>
  );
}
