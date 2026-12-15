import { CallStatus } from "./db";
import { normalizePhoneNumber } from "./phone";
import { DEFAULT_DTMF_FLOW, DtmfOption, getActiveDtmfFlow } from "./dtmfFlow";

export const OUTBOUND_AGENT_FIRST_MESSAGE = DEFAULT_DTMF_FLOW.greetingText;

export interface VapiConfigStatus {
  assistantId: string | null;
  assistantConfigured: boolean;
  privateKeyConfigured: boolean;
  phoneNumberIdConfigured: boolean;
  webhookUrl: string | null;
  callerNumber: string;
  readyForOutbound: boolean;
  missingVars: string[];
}

export function getAppBaseUrl(): string | null {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_BASE_URL ||
    (process.env.NGROK_HOST ? `https://${process.env.NGROK_HOST}` : "");
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed || !trimmed.startsWith("http")) return null;
  return trimmed;
}

export function getVapiConfigStatus(): VapiConfigStatus {
  const assistantId = (
    process.env.VAPI_ASSISTANT_ID ||
    process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID ||
    ""
  )
    .replace(/^["']|["']$/g, "")
    .trim();

  const privateKey = (process.env.VAPI_PRIVATE_KEY || "").trim();
  const phoneNumberId = (process.env.VAPI_PHONE_NUMBER_ID || "").trim();
  const callerNumber = (process.env.EXOTEL_PHONE_NUMBER || "09513886363").trim();
  const appUrl = getAppBaseUrl();

  const assistantConfigured = Boolean(assistantId && !assistantId.includes("your_"));
  const privateKeyConfigured = Boolean(privateKey && !privateKey.includes("your_"));
  const phoneNumberIdConfigured = Boolean(phoneNumberId && !phoneNumberId.includes("your_"));

  const missingVars: string[] = [];
  if (!assistantConfigured) missingVars.push("NEXT_PUBLIC_VAPI_ASSISTANT_ID");
  if (!privateKeyConfigured) missingVars.push("VAPI_PRIVATE_KEY");
  if (!phoneNumberIdConfigured) missingVars.push("VAPI_PHONE_NUMBER_ID");

  return {
    assistantId: assistantConfigured ? assistantId : null,
    assistantConfigured,
    privateKeyConfigured,
    phoneNumberIdConfigured,
    webhookUrl: appUrl ? `${appUrl}/api/webhooks/vapi` : null,
    callerNumber,
    readyForOutbound: assistantConfigured && privateKeyConfigured && phoneNumberIdConfigured,
    missingVars,
  };
}

export interface InitiateVapiCallParams {
  customer: {
    id: number;
    name: string;
    phone: string;
    normalized_phone: string;
  };
  lead: {
    id: number;
    lead_code: string;
  };
  campaign: {
    id: number;
    campaign_code: string;
    assistant_id?: string | null;
  };
  campaignContactId: number;
}

export interface VapiCallResult {
  callId: string;
  status: CallStatus;
  assistantId: string;
  raw: any;
}

export async function initiateVapiOutboundCall(
  params: InitiateVapiCallParams
): Promise<VapiCallResult> {
  const cfg = getVapiConfigStatus();
  if (!cfg.readyForOutbound || !cfg.assistantId) {
    throw new Error(
      `Vapi outbound calling is missing required environment variables: ${cfg.missingVars.join(", ")}. Add them to .env.local to place real calls.`
    );
  }

  const privateKey = process.env.VAPI_PRIVATE_KEY!.trim();
  const phoneNumberId = process.env.VAPI_PHONE_NUMBER_ID!.trim();
  const assistantId = params.campaign.assistant_id?.trim() || cfg.assistantId;

  const e164Customer = normalizePhoneNumber(params.customer.normalized_phone || params.customer.phone);
  if (!e164Customer) {
    throw new Error(`Invalid E.164 phone number for customer ${params.customer.name}`);
  }

  const dtmfFlow = await getActiveDtmfFlow();
  const webhookSecret = process.env.VAPI_WEBHOOK_SECRET?.trim();
  const enabledOptionsSummary = dtmfFlow.options
    .filter((o) => o.enabled)
    .map((o) => `Press ${o.digit}: ${o.serviceName}`)
    .join("; ");

  const assistantOverrides: Record<string, any> = {
    firstMessage: dtmfFlow.greetingText || OUTBOUND_AGENT_FIRST_MESSAGE,
    silenceTimeoutSeconds: Math.min(3600, Math.max(5, Number(dtmfFlow.waitSeconds || 15))),
    keypadInputPlan: {
      enabled: true,
      timeoutSeconds: 2,
      delimiters: ["#"],
      triggerResponseEnabled: true,
      variableName: "selectedOption",
    },
    serverMessages: [
      "status-update",
      "conversation-update",
      "end-of-call-report",
      "hang",
      "dtmf",
      "tool-calls",
    ],
    variableValues: {
      customerId: String(params.customer.id),
      leadId: String(params.lead.id),
      leadCode: params.lead.lead_code,
      customerName: params.customer.name,
      campaignId: String(params.campaign.id),
      customIvrContent: dtmfFlow.scriptContent || "",
      dtmfOptions: enabledOptionsSummary,
    },
  };

  if (cfg.webhookUrl) {
    assistantOverrides.server = {
      url: cfg.webhookUrl,
      ...(webhookSecret ? { secret: webhookSecret } : {}),
    };
  }

  const payload = {
    assistantId,
    phoneNumberId,
    customer: {
      number: e164Customer,
      name: params.customer.name,
    },
    assistantOverrides,
    metadata: {
      customerId: params.customer.id,
      leadId: params.lead.id,
      leadCode: params.lead.lead_code,
      campaignId: params.campaign.id,
      campaignCode: params.campaign.campaign_code,
      campaignContactId: params.campaignContactId,
    },
  };

  const response = await fetch("https://api.vapi.ai/call", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${privateKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = data?.message || data?.error || `Vapi API HTTP ${response.status}`;
    throw new Error(Array.isArray(errMsg) ? errMsg.join("; ") : String(errMsg));
  }

  return {
    callId: data.id,
    status: mapVapiStatusToCallStatus(data.status, data.endedReason),
    assistantId,
    raw: data,
  };
}

export function mapVapiStatusToCallStatus(
  vapiStatus?: string | null,
  endedReason?: string | null
): CallStatus {
  const st = (vapiStatus || "").toLowerCase();
  const reason = (endedReason || "").toLowerCase();

  if (st === "queued" || st === "scheduled") return "Initiating";
  if (st === "ringing") return "Ringing";
  if (st === "in-progress" || st === "forwarding") return "Answered";

  if (st === "ended" || reason) {
    if (
      reason.includes("no-answer") ||
      reason.includes("no_answer") ||
      reason.includes("did-not-answer") ||
      reason.includes("busy") ||
      reason.includes("voicemail") ||
      reason.includes("customer-did-not-answer")
    ) {
      return "No Answer";
    }
    if (
      reason.includes("error") ||
      reason.includes("failed") ||
      reason.includes("rejected") ||
      reason.includes("sip-") ||
      reason.includes("pipeline-error")
    ) {
      return "Failed";
    }
    return "Completed";
  }

  return "Initiating";
}

export interface ExtractedDtmfSelection {
  selectedButton: string | null;
  interestedService: string;
  inputSource: "dtmf" | "none";
}

/**
 * Strictly extracts DTMF keypad selections from Vapi webhook messages/artifacts.
 * Never infers DTMF from speech-to-text transcripts.
 */
export function extractDtmfSelectionFromVapiPayload(
  message: any,
  configuredOptions?: DtmfOption[]
): ExtractedDtmfSelection {
  const candidates: string[] = [];

  // 1. Direct DTMF webhook event
  if (message?.type === "dtmf") {
    const d = message.digit ?? message.digits ?? message.dtmf?.digit;
    if (d !== undefined && d !== null) candidates.push(String(d));
  }

  // 2. keypadInputPlan variableValue
  const varOption =
    message?.artifact?.variables?.selectedOption ??
    message?.call?.artifact?.variables?.selectedOption ??
    message?.variables?.selectedOption;
  if (varOption !== undefined && varOption !== null) {
    candidates.push(String(varOption));
  }

  // 3. Keypad-tagged entries in conversation-update or artifact.messages
  const msgArrays = [
    message?.messages,
    message?.artifact?.messages,
    message?.call?.artifact?.messages,
  ].filter(Array.isArray);

  for (const arr of msgArrays) {
    for (const item of arr) {
      const isKeypad =
        item?.metadata?.keypadEntry === true ||
        (typeof item?.message === "string" && item.message.startsWith("User's Keypad Entry:")) ||
        (typeof item?.content === "string" && item.content.startsWith("User's Keypad Entry:"));

      if (isKeypad) {
        const rawText = String(item.message || item.content || "");
        const cleaned = rawText.replace("User's Keypad Entry:", "").trim();
        if (cleaned) candidates.push(cleaned);
      }
    }
  }

  const activeOptions = (configuredOptions && configuredOptions.length > 0
    ? configuredOptions
    : DEFAULT_DTMF_FLOW.options
  ).filter((o) => o.enabled !== false);

  // Inspect extracted digits strictly against active DTMF options
  for (const raw of candidates) {
    const digitsOnly = raw.replace(/[^0-9*#]/g, "");
    for (const opt of activeOptions) {
      if (digitsOnly.includes(opt.digit)) {
        return {
          selectedButton: opt.digit,
          interestedService: opt.serviceName,
          inputSource: "dtmf",
        };
      }
    }
  }

  return {
    selectedButton: null,
    interestedService: "No Response",
    inputSource: "none",
  };
}
