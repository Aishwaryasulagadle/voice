"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  PhoneOutgoing,
  PhoneCall,
  Globe,
  Smartphone,
  GitBranch,
  Trophy,
  RefreshCw,
  Radio,
  Briefcase,
  Grid,
} from "lucide-react";
import { CallStatusBadge, DtmfBadge, formatDuration } from "@/app/components/StatusBadge";

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [liveSync, setLiveSync] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard");
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!liveSync) return;
    const t = setInterval(loadDashboard, 5000);
    return () => clearInterval(t);
  }, [liveSync, loadDashboard]);

  const calling = data?.calling || {};
  const responses = data?.responses || {};
  const leads = data?.leads || {};
  const dtmfFlow = data?.dtmfFlow;

  const totalResponses =
    Number(responses.press_1 || 0) +
    Number(responses.press_2 || 0) +
    Number(responses.no_response || 0);
  const pct = (n: number, total: number) =>
    total > 0 ? Math.round((n / total) * 100) : 0;

  const kpis = [
    {
      label: "Total Customers",
      value: calling.total_customers || 0,
      sub: "Uploaded & deduplicated",
      icon: Users,
      color: "text-blue-400",
    },
    {
      label: "AI Outbound Calls",
      value: calling.total_ai_calls || 0,
      sub: `${calling.completed_calls || 0} completed • ${calling.answered_calls || 0} answered`,
      icon: PhoneOutgoing,
      color: "text-sky-400",
    },
    {
      label: "Website Interested (Press 1)",
      value: responses.press_1 || 0,
      sub: "DTMF Option 1",
      icon: Globe,
      color: "text-blue-300",
    },
    {
      label: "Mobile App Interested (Press 2)",
      value: responses.press_2 || 0,
      sub: "DTMF Option 2",
      icon: Smartphone,
      color: "text-purple-400",
    },
    {
      label: "Unassigned Interested",
      value: leads.unassigned_interested || 0,
      sub: "Awaiting assignment",
      icon: GitBranch,
      color: "text-amber-400",
    },
    {
      label: "Assigned Leads",
      value: leads.assigned_leads || 0,
      sub: `${leads.contacted_leads || 0} contacted by sales`,
      icon: Briefcase,
      color: "text-cyan-400",
    },
    {
      label: "Executive Calls Made",
      value: calling.total_exec_calls || 0,
      sub: "Two-leg Exotel bridged",
      icon: PhoneCall,
      color: "text-emerald-300",
    },
    {
      label: "Converted Leads",
      value: leads.converted_leads || 0,
      sub: `${leads.lost_leads || 0} lost / not interested`,
      icon: Trophy,
      color: "text-emerald-400",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <LayoutDashboard className="w-6 h-6 text-sky-400" />
            <span>Dashboard Overview</span>
          </h1>
          <p className="text-xs text-blue-300/70 mt-1">
            Live overview of AI Outbound Calling, DTMF responses, Sales Executives, and Campaigns.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setLiveSync((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              liveSync
                ? "bg-emerald-950/70 border-emerald-500/50 text-emerald-300"
                : "bg-blue-950/50 border-blue-900/60 text-blue-300"
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${liveSync ? "animate-pulse text-emerald-400" : ""}`} />
            <span>{liveSync ? "Live Sync ON" : "Live Sync OFF"}</span>
          </button>

          <button
            onClick={loadDashboard}
            className="p-2 rounded-xl bg-blue-950/60 border border-blue-800/60 text-blue-200"
            title="Refresh Overview"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="p-4 rounded-2xl border border-blue-900/60 bg-black/90 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-[11px] text-blue-300/70 font-medium">{item.label}</p>
                <p className="text-3xl font-extrabold text-white mt-1">{item.value}</p>
                <p className="text-[10px] text-blue-400/70 mt-1">{item.sub}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-blue-950/50 border border-blue-900/60">
                <Icon className={`w-5 h-5 ${item.color}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Active DTMF Flow Summary (Read-Only Data View) */}
      {dtmfFlow && (
        <div className="p-5 rounded-3xl border border-blue-900/60 bg-black/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-blue-950/60 border border-blue-800/60">
              <Grid className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Active DTMF Flow: {dtmfFlow.flowName}
              </h2>
              <p className="text-[11px] text-blue-300/70 mt-0.5">
                Wait Timeout: <b>{dtmfFlow.waitSeconds}s</b> • Operated by{" "}
                <b className="text-sky-300">{dtmfFlow.updatedBy || "Admin IVR"}</b>
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {(dtmfFlow.options || []).map((o: any, i: number) => (
                  <span
                    key={i}
                    className="px-2.5 py-0.5 rounded-full bg-blue-950/80 border border-blue-700/50 text-[11px] text-blue-100"
                  >
                    Press {o.digit}: {o.serviceName}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <Link
            href="/admin/login"
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shrink-0 self-start sm:self-center"
          >
            Manage in Admin Panel
          </Link>
        </div>
      )}

      {/* DTMF Distribution & Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 p-5 rounded-3xl border border-blue-900/60 bg-black/90 flex flex-col gap-4">
          <h2 className="text-sm font-extrabold text-white">DTMF Interest Distribution</h2>
          <div className="flex flex-col gap-3 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-blue-200 font-semibold">Press 1 • Website Development</span>
                <span className="font-mono text-sky-300">
                  {responses.press_1 || 0} ({pct(Number(responses.press_1 || 0), totalResponses)}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-blue-950 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-sky-400"
                  style={{ width: `${pct(Number(responses.press_1 || 0), totalResponses)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-purple-200 font-semibold">Press 2 • Mobile App Development</span>
                <span className="font-mono text-purple-300">
                  {responses.press_2 || 0} ({pct(Number(responses.press_2 || 0), totalResponses)}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-blue-950 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-600 to-pink-400"
                  style={{ width: `${pct(Number(responses.press_2 || 0), totalResponses)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-300 font-semibold">No Response / Unanswered</span>
                <span className="font-mono text-zinc-400">
                  {responses.no_response || 0} ({pct(Number(responses.no_response || 0), totalResponses)}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-blue-950 overflow-hidden">
                <div
                  className="h-full bg-zinc-600"
                  style={{ width: `${pct(Number(responses.no_response || 0), totalResponses)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 p-5 rounded-3xl border border-blue-900/60 bg-black/90 flex flex-col gap-4">
          <h2 className="text-sm font-extrabold text-white">Sales Executive Leaderboard</h2>
          {!data?.executives || data.executives.length === 0 ? (
            <p className="text-xs text-blue-300/60 py-6 text-center">No executives yet.</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {data.executives.map((ex: any) => (
                <div
                  key={ex.id}
                  className="p-3 rounded-2xl bg-blue-950/20 border border-blue-900/40 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-white">{ex.name}</p>
                    <p className="text-[10px] font-mono text-sky-300">{ex.executive_code}</p>
                  </div>
                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <span className="block text-[10px] text-blue-300/70">Assigned</span>
                      <span className="font-bold text-white">{ex.assigned_leads}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-blue-300/70">Calls</span>
                      <span className="font-bold text-sky-300">{ex.calls_made}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-blue-300/70">Converted</span>
                      <span className="font-bold text-emerald-400">{ex.converted_leads}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent AI Outbound Calls & Campaigns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-3xl border border-blue-900/60 bg-black/90 overflow-hidden">
          <div className="p-4 border-b border-blue-950/80">
            <h2 className="text-sm font-extrabold text-white">Recent AI Outbound Calls</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-blue-950/30 text-blue-300 uppercase text-[10px]">
                <tr>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Service</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-950/50">
                {!data?.recentCalls || data.recentCalls.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-blue-300/60">
                      No AI outbound calls yet.
                    </td>
                  </tr>
                ) : (
                  data.recentCalls.map((c: any) => (
                    <tr key={c.id}>
                      <td className="p-3">
                        <div className="font-semibold text-white">{c.customer_name}</div>
                        <div className="text-[10px] font-mono text-sky-300">
                          {c.lead_code} • {c.normalized_phone}
                        </div>
                      </td>
                      <td className="p-3">
                        <DtmfBadge button={c.selected_button} service={c.interested_service} />
                      </td>
                      <td className="p-3">
                        <CallStatusBadge status={c.call_status} />
                      </td>
                      <td className="p-3 font-mono text-blue-200">
                        {formatDuration(c.duration_seconds)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl border border-blue-900/60 bg-black/90 overflow-hidden">
          <div className="p-4 border-b border-blue-950/80">
            <h2 className="text-sm font-extrabold text-white">Recent Campaigns</h2>
          </div>
          <div className="p-4 flex flex-col gap-2.5">
            {!data?.campaigns || data.campaigns.length === 0 ? (
              <p className="text-xs text-blue-300/60 text-center py-6">No campaigns launched yet.</p>
            ) : (
              data.campaigns.map((camp: any) => (
                <div
                  key={camp.id}
                  className="p-3 rounded-2xl bg-blue-950/20 border border-blue-900/40 flex items-center justify-between text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-sky-300">{camp.campaign_code}</span>
                      <span className="font-bold text-white truncate">{camp.name}</span>
                    </div>
                    <p className="text-[10px] text-blue-300/70 mt-0.5">
                      {camp.completed_count}/{camp.total_contacts} completed • Concurrency {camp.concurrency}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-950 text-blue-200 border border-blue-700/40 shrink-0">
                    {camp.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
