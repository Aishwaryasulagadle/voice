"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Grid,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  Upload,
  Sparkles,
  FileText,
  Image as ImageIcon,
  PhoneCall,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Wand2,
  Minus,
} from "lucide-react";

interface DtmfOption {
  digit: string;
  serviceName: string;
  promptLabel: string;
  replyMessage: string;
  enabled: boolean;
}

export default function DtmfFlowView() {
  const [flowName, setFlowName] = useState("Default Outbound Service IVR");
  const [greetingText, setGreetingText] = useState("");
  const [scriptContent, setScriptContent] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [options, setOptions] = useState<DtmfOption[]>([]);
  const [waitSeconds, setWaitSeconds] = useState<number>(15);
  const [noResponseMessage, setNoResponseMessage] = useState("No Response");
  const [updatedBy, setUpdatedBy] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const applyFlowState = (flow: any) => {
    setFlowName(flow.flowName || "Outbound IVR Flow");
    setGreetingText(flow.greetingText || "");
    setScriptContent(flow.scriptContent || "");
    setImageDataUrl(flow.imageDataUrl || null);
    setImageName(flow.imageName || null);
    setOptions(Array.isArray(flow.options) ? flow.options : []);
    setWaitSeconds(Number(flow.waitSeconds || 15));
    setNoResponseMessage(flow.noResponseMessage || "No Response");
    setUpdatedBy(flow.updatedBy || null);
    setUpdatedAt(flow.updatedAt || null);
  };

  const loadFlow = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/dtmf-flow");
      const data = await res.json();
      if (res.ok && data.flow) {
        applyFlowState(data.flow);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlow();
  }, [loadFlow]);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/dtmf-flow", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          flowName,
          greetingText,
          scriptContent,
          imageDataUrl,
          imageName,
          options,
          waitSeconds,
          noResponseMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to save DTMF flow" });
      } else {
        applyFlowState(data.flow);
        setFeedback({
          type: "ok",
          text: "DTMF Flow & IVR content saved! All upcoming AI outbound calls will use this script and keypad routing.",
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/dtmf-flow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      const data = await res.json();
      if (res.ok && data.flow) {
        applyFlowState(data.flow);
        setFeedback({ type: "ok", text: "Reset DTMF Flow to default Website / Mobile App menu." });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFeedback({ type: "err", text: "Please select an image file (PNG, JPG, WEBP)." });
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setFeedback({ type: "err", text: "Image size must be under 3MB." });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setImageDataUrl(String(reader.result || ""));
      setImageName(file.name);
      setFeedback({
        type: "ok",
        text: `Loaded "${file.name}". Click "Extract IVR Text from Photo" to auto-fill script & DTMF buttons, or edit text manually.`,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleExtractFromPhoto = async () => {
    if (!imageDataUrl) return;
    setExtracting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/dtmf-flow/extract-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl, imageName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Image extraction failed" });
      } else {
        if (data.extractedText) setScriptContent(data.extractedText);
        if (data.suggestedGreeting) setGreetingText(data.suggestedGreeting);
        if (Array.isArray(data.suggestedOptions) && data.suggestedOptions.length > 0) {
          setOptions(data.suggestedOptions);
        }
        setFeedback({
          type: "ok",
          text: "Extracted IVR content & DTMF options from your photo! Review and click Save DTMF Flow.",
        });
      }
    } finally {
      setExtracting(false);
    }
  };

  const buildGreetingFromOptions = () => {
    const enabled = options.filter((o) => o.enabled && o.digit && o.serviceName);
    const lines = enabled.map(
      (o) => o.promptLabel || `Press ${o.digit} for ${o.serviceName}.`
    );
    const servicesList = enabled.map((o) => o.serviceName).join(" and ");
    setGreetingText(
      `Hello! Welcome. We provide ${servicesList}. Please select: ${lines.join(" ")}`
    );
  };

  const addOption = () => {
    const nextDigit = String(options.length + 1);
    setOptions((prev) => [
      ...prev,
      {
        digit: nextDigit,
        serviceName: `Service ${nextDigit}`,
        promptLabel: `Press ${nextDigit} for Service ${nextDigit}`,
        replyMessage: `Thank you for selecting Service ${nextDigit}. Our team will contact you shortly.`,
        enabled: true,
      },
    ]);
  };

  const updateOption = (index: number, patch: Partial<DtmfOption>) => {
    setOptions((prev) => prev.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  };

  const removeOption = (index: number) => {
    setOptions((prev) => prev.filter((_, i) => i !== index));
  };

  const updateWaitSeconds = (next: number) => {
    const clamped = Math.min(300, Math.max(5, Math.round(next || 15)));
    setWaitSeconds(clamped);
  };

  if (loading) {
    return (
      <div className="p-10 rounded-3xl border border-slate-200 bg-white flex items-center justify-center gap-2 text-xs text-slate-600">
        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
        <span>Loading DTMF Flow configuration...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <Grid className="w-6 h-6 text-blue-600" />
            <span>DTMF Flow & IVR Content Builder</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Write your IVR calling script as text or upload a photo of your content, and configure keypad DTMF routing (Press 1, Press 2, etc.).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefault}
            disabled={saving}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save DTMF Flow</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Top Grid: Text Content Editor + Photo Content Uploader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Write Text Content */}
        <div className="lg:col-span-7 p-5 rounded-3xl border border-slate-200 bg-white shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <span>Write IVR Calling Content (Text)</span>
            </h2>
            {updatedAt && updatedAt !== new Date(0).toISOString() && (
              <span className="text-[10px] text-slate-500">
                Operated by <b>{updatedBy || "Admin"}</b> • {new Date(updatedAt).toLocaleString()}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                DTMF Flow Name
              </label>
              <input
                type="text"
                value={flowName}
                onChange={(e) => setFlowName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                DTMF Wait Time (Seconds)
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateWaitSeconds(waitSeconds - 1)}
                  disabled={waitSeconds <= 5}
                  className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 disabled:opacity-40"
                  title="Decrease seconds"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={waitSeconds}
                  onChange={(e) => updateWaitSeconds(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-center text-xs font-extrabold text-blue-700 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => updateWaitSeconds(waitSeconds + 1)}
                  disabled={waitSeconds >= 300}
                  className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 disabled:opacity-40"
                  title="Increase seconds"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-slate-700">
                AI Spoken Greeting (When Customer Answers)
              </label>
              <button
                type="button"
                onClick={buildGreetingFromOptions}
                className="text-[11px] font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
              >
                <Wand2 className="w-3 h-3" />
                <span>Auto-build from Keypad Options</span>
              </button>
            </div>
            <textarea
              rows={4}
              value={greetingText}
              onChange={(e) => setGreetingText(e.target.value)}
              placeholder="Hello! Welcome. Please select Press 1 for..."
              className="w-full p-3 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500 resize-y"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Detailed IVR Script / Offer Content (Context for AI Voice Agent)
            </label>
            <textarea
              rows={5}
              value={scriptContent}
              onChange={(e) => setScriptContent(e.target.value)}
              placeholder="Write or paste your services, pricing, call script, or offer details for the AI voice agent..."
              className="w-full p-3 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500 resize-y"
            />
          </div>
        </div>

        {/* Right: Upload Photo of Content */}
        <div className="lg:col-span-5 p-5 rounded-3xl border border-slate-200 bg-white shadow-sm flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 mb-1">
              <ImageIcon className="w-4 h-4 text-blue-600" />
              <span>Upload Photo of Content (Brochure / Script)</span>
            </h2>
            <p className="text-[11px] text-slate-500">
              Upload a photo or screenshot of your IVR menu, flyer, or handwritten script. Extract text & Press 1/2/3 buttons automatically with AI Vision.
            </p>
          </div>

          {imageDataUrl ? (
            <div className="flex flex-col gap-3">
              <div className="relative rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center max-h-56">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageDataUrl}
                  alt={imageName || "Uploaded IVR Content"}
                  className="max-h-56 w-auto object-contain"
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="truncate font-medium">{imageName || "content-image"}</span>
                <button
                  type="button"
                  onClick={() => {
                    setImageDataUrl(null);
                    setImageName(null);
                  }}
                  className="text-red-600 hover:underline font-semibold"
                >
                  Remove Photo
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExtractFromPhoto}
                  disabled={extracting}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {extracting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>Extract IVR Text from Photo</span>
                </button>

                <label className="py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer">
                  Replace
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageSelect}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          ) : (
            <label className="flex-1 min-h-[210px] flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 cursor-pointer transition-all text-center">
              <Upload className="w-8 h-8 text-blue-600 mb-2" />
              <span className="text-xs font-bold text-slate-800">
                Click to Upload Content Photo
              </span>
              <span className="text-[11px] text-slate-500 mt-1">
                PNG, JPG, JPEG, WEBP (max 3MB)
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>

      {/* Bottom Grid: DTMF Keypad Options Builder + Visual Call Flow Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Keypad Options */}
        <div className="lg:col-span-7 p-5 rounded-3xl border border-slate-200 bg-white shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Grid className="w-4 h-4 text-blue-600" />
              <span>DTMF Keypad Menu Options</span>
            </h2>

            <button
              type="button"
              onClick={addOption}
              className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-bold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Keypad Option</span>
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {options.map((opt, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-500">Key:</span>
                    <input
                      type="text"
                      maxLength={2}
                      value={opt.digit}
                      onChange={(e) => updateOption(idx, { digit: e.target.value })}
                      className="w-12 px-2 py-1 rounded-lg bg-white border border-slate-300 text-center font-mono font-extrabold text-blue-700 text-xs"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer ml-2">
                      <input
                        type="checkbox"
                        checked={opt.enabled}
                        onChange={(e) => updateOption(idx, { enabled: e.target.checked })}
                      />
                      <span>Active</span>
                    </label>
                  </div>

                  {options.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      title="Remove option"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      Interested Service Name (Saved to CRM)
                    </label>
                    <input
                      type="text"
                      value={opt.serviceName}
                      onChange={(e) => updateOption(idx, { serviceName: e.target.value })}
                      placeholder="e.g. Website Development"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      Spoken Option Prompt
                    </label>
                    <input
                      type="text"
                      value={opt.promptLabel}
                      onChange={(e) => updateOption(idx, { promptLabel: e.target.value })}
                      placeholder="e.g. Press 1 for Website Development"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    AI Confirmation Reply After Keypress
                  </label>
                  <input
                    type="text"
                    value={opt.replyMessage}
                    onChange={(e) => updateOption(idx, { replyMessage: e.target.value })}
                    placeholder="Thank you for selecting..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Visual DTMF Flow Preview */}
        <div className="lg:col-span-5 p-5 rounded-3xl border border-slate-200 bg-white shadow-sm flex flex-col gap-4">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-blue-600" />
            <span>Live IVR Call Flow Preview</span>
          </h2>

          <div className="flex flex-col gap-3">
            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200">
              <span className="text-[10px] font-bold uppercase text-blue-700">
                Step 1 • Customer Answers
              </span>
              <p className="text-xs text-slate-800 mt-1 leading-relaxed">
                &ldquo;{greetingText || "No greeting configured"}&rdquo;
              </p>
            </div>

            <div className="pl-4 border-l-2 border-blue-300 flex flex-col gap-2.5 ml-3">
              {options
                .filter((o) => o.enabled)
                .map((opt, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-2.5"
                  >
                    <span className="w-7 h-7 rounded-xl bg-blue-600 text-white font-mono font-extrabold text-xs flex items-center justify-center shrink-0">
                      {opt.digit}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">{opt.serviceName}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{opt.replyMessage}</p>
                    </div>
                  </div>
                ))}

              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
                <span className="w-7 h-7 rounded-xl bg-amber-500 text-white font-mono font-extrabold text-xs flex items-center justify-center shrink-0">
                  {waitSeconds}s
                </span>
                <div>
                  <p className="text-xs font-bold text-amber-900">
                    {noResponseMessage} (After {waitSeconds} Seconds Wait)
                  </p>
                  <p className="text-[11px] text-amber-700 mt-0.5">
                    Waits {waitSeconds} seconds for keypad input. If no key is pressed, saves as No Response for end-of-campaign retry.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
