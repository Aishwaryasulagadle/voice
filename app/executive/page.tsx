"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  PhoneCall,
  LogOut,
  Volume2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Send,
  Loader2,
  ShieldCheck,
  Clock,
  History,
  Search,
  Users,
  Trophy,
  Mic,
  Square,
  Upload,
  Disc,
  Radio,
  Bot,
} from "lucide-react";
import {
  CallStatusBadge,
  DtmfBadge,
  LeadStatusBadge,
  formatDuration,
} from "@/app/components/StatusBadge";

const LEAD_STATUS_OPTIONS = [
  "New Lead",
  "Assigned",
  "Contacted",
  "Interested",
  "Follow-up Pending",
  "Converted",
  "Not Interested",
  "Lost",
];

export default function SalesExecutiveDashboardPage() {
  const router = useRouter();
  const [executive, setExecutive] = useState<any>(null);
  const [leads, setLeads] = useState<any[]>([]);
  const [exotelConfig, setExotelConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [callingLeadId, setCallingLeadId] = useState<number | null>(null);
  const [savingLeadId, setSavingLeadId] = useState<number | null>(null);

  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<number, string>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");
  const [recordCallsEnabled, setRecordCallsEnabled] = useState(true);
  const [liveSync, setLiveSync] = useState(true);
  const [recordingLeadId, setRecordingLeadId] = useState<number | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [uploadingRecLeadId, setUploadingRecLeadId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const prevLeadCountRef = useRef<number | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recSecondsRef = useRef(0);

  const loadLeads = useCallback(async () => {
    try {
      const res = await fetch("/api/executive/leads");
      if (res.status === 401 || res.status === 403) {
        router.replace("/executive/login");
        return;
      }
      const data = await res.json();
      if (res.ok) {
        const nextLeads = data.leads || [];
        if (
          prevLeadCountRef.current !== null &&
          nextLeads.length > prevLeadCountRef.current
        ) {
          const diff = nextLeads.length - prevLeadCountRef.current;
          setFeedback({
            type: "ok",
            text: `${diff} new customer lead${diff > 1 ? "s" : ""} automatically received from AI Voice Agent!`,
          });
        }
        prevLeadCountRef.current = nextLeads.length;
        setExecutive(data.executive);
        setLeads(nextLeads);
        setExotelConfig(data.exotelConfig || null);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadLeads();
    return () => {
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [loadLeads]);

  useEffect(() => {
    if (!liveSync) return;
    const t = setInterval(loadLeads, 4000);
    return () => clearInterval(t);
  }, [liveSync, loadLeads]);

  const blobToDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ""));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

  const saveRecordingToLead = async (leadId: number, blob: Blob, durationSec: number) => {
    setUploadingRecLeadId(leadId);
    setFeedback(null);
    try {
      const audioDataUrl = await blobToDataUrl(blob);
      const res = await fetch("/api/executive/recordings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId,
          audioDataUrl,
          durationSeconds: durationSec,
          note: (noteDrafts[leadId] || "").trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to save recording" });
      } else {
        setFeedback({ type: "ok", text: "Audio recording saved under Lead ID!" });
        loadLeads();
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Failed to upload recording" });
    } finally {
      setUploadingRecLeadId(null);
    }
  };

  const startVoiceRecording = async (leadId: number) => {
    if (recordingLeadId !== null) return;
    setFeedback(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      recSecondsRef.current = 0;
      setRecordingSeconds(0);

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e: BlobEvent) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        if (recTimerRef.current) {
          clearInterval(recTimerRef.current);
          recTimerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        const duration = recSecondsRef.current;
        setRecordingLeadId(null);
        setRecordingSeconds(0);

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size > 0) {
          await saveRecordingToLead(leadId, blob, duration);
        }
      };

      recorder.start(250);
      setRecordingLeadId(leadId);
      recTimerRef.current = setInterval(() => {
        recSecondsRef.current += 1;
        setRecordingSeconds(recSecondsRef.current);
      }, 1000);
    } catch (err: any) {
      setFeedback({
        type: "err",
        text: err?.message || "Microphone access denied or unavailable.",
      });
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const handleUploadAudioFile = async (
    leadId: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await saveRecordingToLead(leadId, file, 0);
  };

  const handleCallNow = async (leadId: number) => {
    setFeedback(null);
    setCallingLeadId(leadId);
    try {
      const res = await fetch("/api/executive/call-now", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, record: recordCallsEnabled }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to initiate outbound call" });
      } else {
        setFeedback({ type: "ok", text: data.message });
        loadLeads();
      }
    } finally {
      setCallingLeadId(null);
    }
  };

  const handleSaveNoteAndStatus = async (leadId: number, currentStatus: string) => {
    const note = (noteDrafts[leadId] || "").trim();
    const leadStatus = statusDrafts[leadId] || currentStatus;
    if (!note && leadStatus === currentStatus) return;

    setFeedback(null);
    setSavingLeadId(leadId);
    try {
      const res = await fetch("/api/executive/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, note, leadStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to save follow-up" });
      } else {
        setNoteDrafts((prev) => ({ ...prev, [leadId]: "" }));
        setFeedback({ type: "ok", text: "Follow-up note & status saved under Lead ID." });
        loadLeads();
      }
    } finally {
      setSavingLeadId(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/executive/login");
  };

  const totalExecCalls = leads.reduce(
    (sum, l) => sum + (l.callHistory || []).filter((c: any) => c.call_type === "executive_outbound").length,
    0
  );
  const pendingFollowUps = leads.filter(
    (l) => !l.lead_status || ["New Lead", "Assigned", "Follow-up Pending"].includes(l.lead_status)
  ).length;
  const contactedCount = leads.filter((l) => l.lead_status === "Contacted" || l.lead_status === "Interested").length;
  const convertedCount = leads.filter((l) => l.lead_status === "Converted").length;

  const filteredLeads = leads.filter((l) => {
    if (statusFilter && l.lead_status !== statusFilter) return false;
    if (serviceFilter && l.interested_service !== serviceFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = [l.lead_code, l.customer_name, l.normalized_phone, l.customer_phone, l.interested_service]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-blue-100 flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
        <span className="text-sm">Loading Sales Executive Dashboard...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-blue-50 bg-grid-pattern p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-6">
        {/* Top Bar */}
        <header className="p-4 sm:p-5 rounded-3xl border border-blue-900/60 bg-black/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-500 to-sky-500 flex items-center justify-center shadow-lg">
              <Briefcase className="w-5 h-5 text-black" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white">
                Sales Executive Dashboard
              </h1>
              <p className="text-xs text-blue-300/70">
                Logged in as <b className="text-white">{executive?.name}</b> ({executive?.executiveCode}) • Phone:{" "}
                <span className="font-mono text-sky-300">{executive?.phone}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLiveSync((v) => !v)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                liveSync
                  ? "bg-emerald-950/70 border-emerald-500/50 text-emerald-300"
                  : "bg-blue-950/50 border-blue-900/60 text-blue-300"
              }`}
              title="Automatically receive new leads from AI Voice Agent"
            >
              <Radio className={`w-3.5 h-3.5 ${liveSync ? "animate-pulse text-emerald-400" : ""}`} />
              <span>{liveSync ? "Auto-Receive ON" : "Auto-Receive OFF"}</span>
            </button>
            {executive?.role === "admin" && (
              <Link
                href="/admin"
                className="px-3.5 py-2 rounded-xl bg-blue-950/70 hover:bg-blue-900/70 border border-blue-700/50 text-xs font-bold text-blue-200 inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                <span>Admin Dashboard</span>
              </Link>
            )}
            <button
              onClick={loadLeads}
              className="p-2 rounded-xl bg-blue-950/60 border border-blue-800/60 text-blue-200"
              title="Refresh leads"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl bg-red-950/50 hover:bg-red-900/60 border border-red-600/40 text-xs font-bold text-red-200 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Exotel Warning if EXOTEL_SID missing */}
        {exotelConfig && !exotelConfig.readyForTwoLegCall && (
          <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Exotel Two-Leg Bridging Configuration Needed</p>
              <p className="text-amber-200/80 mt-0.5">
                Missing in <code>.env.local</code>:{" "}
                <code className="px-1.5 py-0.5 rounded bg-black/60 text-amber-300">
                  {exotelConfig.missingVars?.join(", ")}
                </code>
                . Real human-to-customer CALL NOW uses Exotel{" "}
                <code>Calls/connect.json</code> with CallerId <code>{exotelConfig.callerId}</code>.
              </p>
            </div>
          </div>
        )}

        {feedback && (
          <div
            className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2 ${
              feedback.type === "ok"
                ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-200"
                : "bg-red-950/60 border-red-500/40 text-red-200"
            }`}
          >
            {feedback.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Executive KPI Cards & Filter Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="p-4 rounded-2xl border border-blue-900/60 bg-black/90 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-blue-300/70">Assigned Leads</p>
              <p className="text-2xl font-extrabold text-white mt-0.5">{leads.length}</p>
            </div>
            <Users className="w-5 h-5 text-blue-400" />
          </div>
          <div className="p-4 rounded-2xl border border-blue-900/60 bg-black/90 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-blue-300/70">Pending Follow-up</p>
              <p className="text-2xl font-extrabold text-amber-400 mt-0.5">{pendingFollowUps}</p>
            </div>
            <Clock className="w-5 h-5 text-amber-400" />
          </div>
          <div className="p-4 rounded-2xl border border-blue-900/60 bg-black/90 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-blue-300/70">Contacted / Active</p>
              <p className="text-2xl font-extrabold text-cyan-300 mt-0.5">{contactedCount}</p>
            </div>
            <Briefcase className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="p-4 rounded-2xl border border-blue-900/60 bg-black/90 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-blue-300/70">Converted</p>
              <p className="text-2xl font-extrabold text-emerald-400 mt-0.5">{convertedCount}</p>
            </div>
            <Trophy className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="p-4 rounded-2xl border border-blue-900/60 bg-black/90 flex items-center justify-between col-span-2 lg:col-span-1">
            <div>
              <p className="text-[11px] text-blue-300/70">My Calls Made</p>
              <p className="text-2xl font-extrabold text-sky-300 mt-0.5">{totalExecCalls}</p>
            </div>
            <PhoneCall className="w-5 h-5 text-sky-400" />
          </div>
        </div>

        <div className="p-3.5 rounded-2xl border border-blue-900/60 bg-black/90 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-blue-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Lead ID, customer name, phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-black border border-blue-900/80 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-black border border-blue-900/80 text-xs text-blue-100"
          >
            <option value="">All Services</option>
            <option value="Website Development">Website Development (1)</option>
            <option value="Mobile Application Development">Mobile App Dev (2)</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-black border border-blue-900/80 text-xs text-blue-100"
          >
            <option value="">All Lead Statuses</option>
            {LEAD_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {/* Assigned Leads List */}
        {filteredLeads.length === 0 ? (
          <div className="p-12 rounded-3xl border border-blue-900/60 bg-black/90 text-center text-sm text-blue-300/70">
            {leads.length === 0
              ? "No leads assigned to you yet. When Admin assigns interested Press 1 / Press 2 leads to you, they will appear here."
              : "No assigned leads match your current filter."}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {filteredLeads.map((lead) => (
              <div
                key={lead.lead_id}
                className="rounded-3xl border border-blue-900/60 bg-black/90 p-5 flex flex-col gap-4 shadow-xl shadow-blue-950/30"
              >
                {/* Top Summary + CALL NOW Button */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-blue-950/80 pb-4">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-950 text-sky-300 border border-blue-600/40 font-mono text-xs font-bold">
                        {lead.lead_code}
                      </span>
                      <h2 className="text-lg font-extrabold text-white">{lead.customer_name}</h2>
                      <span className="font-mono text-sm text-blue-100">
                        {lead.normalized_phone || lead.customer_phone}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <DtmfBadge button={lead.selected_button} service={lead.interested_service} />
                      <LeadStatusBadge status={lead.lead_status} />
                      {lead.ai_call_status && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-blue-300/80">
                          AI Call: <CallStatusBadge status={lead.ai_call_status} />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setRecordCallsEnabled((v) => !v)}
                      className={`px-3.5 py-2.5 rounded-2xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                        recordCallsEnabled
                          ? "bg-rose-950/60 border-rose-500/50 text-rose-200"
                          : "bg-zinc-900 border-zinc-700 text-zinc-400"
                      }`}
                      title="Toggle automatic call recording for Exotel CALL NOW"
                    >
                      <Disc
                        className={`w-3.5 h-3.5 ${
                          recordCallsEnabled ? "text-rose-400 animate-pulse" : "text-zinc-500"
                        }`}
                      />
                      <span>Record Call: {recordCallsEnabled ? "ON" : "OFF"}</span>
                    </button>

                    <button
                      onClick={() => handleCallNow(lead.lead_id)}
                      disabled={callingLeadId === lead.lead_id}
                      className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-400 hover:to-green-400 text-black font-extrabold text-xs tracking-wide uppercase shadow-lg shadow-emerald-950/60 flex items-center justify-center gap-2 disabled:opacity-50 shrink-0 transition-all"
                    >
                      {callingLeadId === lead.lead_id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <PhoneCall className="w-4 h-4" />
                      )}
                      <span>CALL NOW</span>
                    </button>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-blue-950/20 border border-blue-900/40">
                    <span className="block text-[10px] text-blue-400 uppercase">AI Call Date</span>
                    <span className="text-blue-100 font-medium">
                      {lead.ai_call_date ? new Date(lead.ai_call_date).toLocaleString() : "-"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-950/20 border border-blue-900/40">
                    <span className="block text-[10px] text-blue-400 uppercase">Assignment Date</span>
                    <span className="text-blue-100 font-medium">
                      {lead.assigned_at ? new Date(lead.assigned_at).toLocaleString() : "-"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-950/20 border border-blue-900/40">
                    <span className="block text-[10px] text-blue-400 uppercase">Assigned Executive</span>
                    <span className="text-white font-semibold">
                      {lead.assigned_executive_name || executive?.name}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-950/20 border border-blue-900/40">
                    <span className="block text-[10px] text-blue-400 uppercase mb-1">
                      AI Call Recording
                    </span>
                    {lead.ai_recording_url ? (
                      <div className="flex flex-col gap-1.5">
                        <audio
                          controls
                          preload="none"
                          src={lead.ai_recording_url}
                          className="w-full h-8"
                        />
                        <a
                          href={lead.ai_recording_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:underline font-semibold text-[11px]"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Open AI Recording</span>
                        </a>
                      </div>
                    ) : (
                      <span className="text-zinc-500">Not available</span>
                    )}
                  </div>
                </div>

                {/* Data Automatically Received from AI Voice Agent */}
                {(lead.ai_summary ||
                  lead.lead_summary ||
                  lead.ai_transcript ||
                  lead.meeting_topic ||
                  lead.preferred_day ||
                  lead.customer_email) && (
                  <div className="p-3.5 rounded-2xl bg-sky-950/20 border border-sky-800/40 flex flex-col gap-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sky-300 flex items-center gap-1.5">
                        <Bot className="w-3.5 h-3.5" />
                        <span>AI Voice Agent Captured Details</span>
                      </span>
                      {lead.source && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-950 text-blue-200 border border-blue-800/60 uppercase">
                          {lead.source}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] text-blue-200/80">
                      {lead.customer_email && <span>Email: <b>{lead.customer_email}</b></span>}
                      {lead.meeting_topic && <span>Topic: <b>{lead.meeting_topic}</b></span>}
                      {(lead.preferred_day || lead.preferred_time) && (
                        <span>
                          Preferred Slot: <b>{lead.preferred_day || ""} {lead.preferred_time || ""}</b>
                        </span>
                      )}
                    </div>
                    {(lead.ai_summary || lead.lead_summary) && (
                      <p className="text-[11px] text-blue-100 leading-relaxed">
                        {lead.ai_summary || lead.lead_summary}
                      </p>
                    )}
                    {lead.ai_transcript && (
                      <details className="text-[11px] text-blue-300/80">
                        <summary className="cursor-pointer font-semibold text-sky-300 hover:underline">
                          View AI Call Transcript
                        </summary>
                        <pre className="mt-1.5 p-2.5 rounded-xl bg-black/60 border border-blue-950 whitespace-pre-wrap font-sans text-[11px] text-blue-100 max-h-40 overflow-y-auto">
                          {lead.ai_transcript}
                        </pre>
                      </details>
                    )}
                  </div>
                )}

                {/* Executive Call Recordings & Voice Memo Recorder */}
                <div className="p-4 rounded-2xl bg-blue-950/20 border border-blue-900/50 flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <Mic className="w-4 h-4 text-rose-400" />
                      <span>
                        Call Recordings & Voice Memos ({lead.recordings?.length || 0})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {recordingLeadId === lead.lead_id ? (
                        <button
                          type="button"
                          onClick={stopVoiceRecording}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 animate-pulse"
                        >
                          <Square className="w-3.5 h-3.5 fill-white" />
                          <span>Stop & Save ({formatDuration(recordingSeconds)})</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startVoiceRecording(lead.lead_id)}
                          disabled={
                            recordingLeadId !== null || uploadingRecLeadId === lead.lead_id
                          }
                          className="px-3.5 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
                        >
                          {uploadingRecLeadId === lead.lead_id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Mic className="w-3.5 h-3.5 text-rose-400" />
                          )}
                          <span>Record Audio</span>
                        </button>
                      )}

                      <label className="px-3.5 py-2 rounded-xl bg-blue-950/70 hover:bg-blue-900/80 border border-blue-700/50 text-blue-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-sky-400" />
                        <span>Upload Audio</span>
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={(e) => handleUploadAudioFile(lead.lead_id, e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {lead.recordings && lead.recordings.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {lead.recordings.map((rec: any) => (
                        <div
                          key={rec.id}
                          className="p-2.5 rounded-xl bg-black/70 border border-blue-900/40 flex flex-col gap-1.5"
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-sky-300 uppercase">
                              {rec.provider === "browser_mic"
                                ? "Executive Voice Recording"
                                : `${rec.provider} Call Recording`}
                            </span>
                            <span className="text-[10px] text-blue-300/70">
                              {formatDuration(rec.duration_seconds)} •{" "}
                              {new Date(rec.created_at).toLocaleString()}
                            </span>
                          </div>
                          <audio
                            controls
                            preload="metadata"
                            src={rec.recording_url}
                            className="w-full h-8"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-blue-300/60">
                      Turn <b>Record Call: ON</b> before clicking <b>CALL NOW</b> to record calls via Exotel, or click <b>Record Audio</b> to save a voice recording directly to this Lead ID.
                    </p>
                  )}
                </div>

                {/* Follow-up Status + Note Input */}
                <div className="p-4 rounded-2xl bg-blue-950/15 border border-blue-900/50 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                  <select
                    value={statusDrafts[lead.lead_id] ?? lead.lead_status ?? "Assigned"}
                    onChange={(e) =>
                      setStatusDrafts((prev) => ({ ...prev, [lead.lead_id]: e.target.value }))
                    }
                    className="px-3 py-2.5 rounded-xl bg-black border border-blue-900/80 text-xs text-white"
                  >
                    {LEAD_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    placeholder="Add follow-up note (e.g. Customer interested in website development, demo on Friday)..."
                    value={noteDrafts[lead.lead_id] || ""}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [lead.lead_id]: e.target.value }))
                    }
                    className="flex-1 px-3 py-2.5 rounded-xl bg-black border border-blue-900/80 text-xs text-white focus:outline-none focus:border-blue-500"
                  />

                  <button
                    onClick={() => handleSaveNoteAndStatus(lead.lead_id, lead.lead_status)}
                    disabled={savingLeadId === lead.lead_id}
                    className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {savingLeadId === lead.lead_id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Save Update</span>
                  </button>
                </div>

                {/* Same Lead ID Call & Notes History */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
                  <div className="p-3.5 rounded-2xl bg-black/60 border border-blue-950/80">
                    <h3 className="text-[11px] font-bold text-blue-300 uppercase flex items-center gap-1.5 mb-2">
                      <History className="w-3.5 h-3.5 text-sky-400" />
                      <span>Call Records ({lead.callHistory?.length || 0})</span>
                    </h3>
                    <div className="flex flex-col gap-2 max-h-40 overflow-y-auto">
                      {(lead.callHistory || []).map((c: any) => (
                        <div
                          key={c.id}
                          className="p-2 rounded-xl bg-blue-950/20 border border-blue-900/30 text-[11px] flex items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-bold text-white">
                              {c.call_type === "ai_outbound" ? "AI Outbound Call" : `Executive Call (${c.executive_name || "You"})`}
                            </span>
                            <div className="text-[10px] text-blue-300/70 flex items-center gap-2">
                              <Clock className="w-3 h-3" />
                              <span>{new Date(c.created_at).toLocaleString()}</span>
                              <span>• {formatDuration(c.duration_seconds)}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {c.recording_url && (
                              <a
                                href={c.recording_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-sky-400 hover:underline text-[10px]"
                              >
                                Recording
                              </a>
                            )}
                            <CallStatusBadge status={c.call_status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-black/60 border border-blue-950/80">
                    <h3 className="text-[11px] font-bold text-blue-300 uppercase mb-2">
                      Follow-up Notes ({lead.followUpNotes?.length || 0})
                    </h3>
                    {!lead.followUpNotes || lead.followUpNotes.length === 0 ? (
                      <p className="text-[11px] text-blue-300/50 italic">No follow-up notes added yet.</p>
                    ) : (
                      <div className="flex flex-col gap-2 max-h-40 overflow-y-auto">
                        {lead.followUpNotes.map((n: any) => (
                          <div
                            key={n.id}
                            className="p-2 rounded-xl bg-blue-950/20 border border-blue-900/30 text-[11px]"
                          >
                            <p className="text-white">{n.note}</p>
                            <p className="text-[10px] text-blue-400/70 mt-0.5">
                              {n.executive_name || "Executive"} • {n.lead_status || ""} •{" "}
                              {new Date(n.created_at).toLocaleString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
