import { ensureSchema } from "./db";

export interface DtmfOption {
  digit: string;
  serviceName: string;
  promptLabel: string;
  replyMessage: string;
  enabled: boolean;
}

export interface DtmfFlowConfig {
  flowName: string;
  greetingText: string;
  scriptContent: string;
  imageDataUrl: string | null;
  imageName: string | null;
  options: DtmfOption[];
  waitSeconds: number;
  noResponseMessage: string;
  updatedBy: string;
  updatedAt: string;
}

export const DEFAULT_DTMF_FLOW: DtmfFlowConfig = {
  flowName: "Default Outbound Service IVR",
  greetingText:
    "Hello! Welcome. We provide website development and mobile application development services. " +
    "Are you interested in creating a website or a mobile application? " +
    "Please select: Press 1 for Website Development. Press 2 for Mobile Application Development.",
  scriptContent:
    "We provide Website Development (custom web portals, Next.js, full-stack applications) and Mobile Application Development (iOS & Android apps). Ask the caller to press 1 for Website Development or press 2 for Mobile Application Development.",
  imageDataUrl: null,
  imageName: null,
  options: [
    {
      digit: "1",
      serviceName: "Website Development",
      promptLabel: "Press 1 for Website Development",
      replyMessage:
        "Thank you for selecting Website Development. Our specialist team will reach out to you shortly.",
      enabled: true,
    },
    {
      digit: "2",
      serviceName: "Mobile Application Development",
      promptLabel: "Press 2 for Mobile Application Development",
      replyMessage:
        "Thank you for selecting Mobile Application Development. Our specialist team will reach out to you shortly.",
      enabled: true,
    },
  ],
  waitSeconds: 15,
  noResponseMessage: "No Response",
  updatedBy: "Admin IVR",
  updatedAt: new Date(0).toISOString(),
};

const SETTINGS_KEY = "dtmf_flow_config";

export async function getActiveDtmfFlow(): Promise<DtmfFlowConfig> {
  try {
    const sql = await ensureSchema();
    if (!sql) return DEFAULT_DTMF_FLOW;

    const rows = await sql`
      SELECT value, updated_at
      FROM app_settings
      WHERE key = ${SETTINGS_KEY}
      LIMIT 1;
    `;
    const val = rows[0]?.value;
    if (!val || typeof val !== "object") return DEFAULT_DTMF_FLOW;

    const options = Array.isArray(val.options) && val.options.length > 0
      ? val.options.map((o: any) => ({
          digit: String(o.digit || "").replace(/[^0-9*#]/g, "").slice(0, 2) || "1",
          serviceName: String(o.serviceName || "General Service").trim(),
          promptLabel: String(o.promptLabel || "").trim(),
          replyMessage: String(o.replyMessage || "").trim(),
          enabled: o.enabled !== false,
        }))
      : DEFAULT_DTMF_FLOW.options;

    return {
      flowName: String(val.flowName || DEFAULT_DTMF_FLOW.flowName),
      greetingText: String(val.greetingText || DEFAULT_DTMF_FLOW.greetingText),
      scriptContent: String(val.scriptContent ?? DEFAULT_DTMF_FLOW.scriptContent),
      imageDataUrl: typeof val.imageDataUrl === "string" && val.imageDataUrl ? val.imageDataUrl : null,
      imageName: typeof val.imageName === "string" && val.imageName ? val.imageName : null,
      options,
      waitSeconds: Math.min(300, Math.max(5, Number(val.waitSeconds || 15))),
      noResponseMessage: String(val.noResponseMessage || "No Response"),
      updatedBy: String(val.updatedBy || "Admin IVR"),
      updatedAt: rows[0]?.updated_at
        ? new Date(rows[0].updated_at).toISOString()
        : new Date().toISOString(),
    };
  } catch (err) {
    console.warn("getActiveDtmfFlow fallback to default:", err);
    return DEFAULT_DTMF_FLOW;
  }
}

export async function saveDtmfFlow(input: Partial<DtmfFlowConfig>): Promise<DtmfFlowConfig> {
  const sql = await ensureSchema();
  if (!sql) throw new Error("Database unavailable");

  const options: DtmfOption[] = Array.isArray(input.options) && input.options.length > 0
    ? input.options
        .map((o) => ({
          digit: String(o.digit || "").replace(/[^0-9*#]/g, "").slice(0, 2),
          serviceName: String(o.serviceName || "").trim(),
          promptLabel: String(o.promptLabel || "").trim(),
          replyMessage: String(o.replyMessage || "").trim(),
          enabled: o.enabled !== false,
        }))
        .filter((o) => o.digit && o.serviceName)
    : DEFAULT_DTMF_FLOW.options;

  if (options.length === 0) {
    throw new Error("At least one valid DTMF keypad option is required.");
  }

  const imageDataUrl =
    typeof input.imageDataUrl === "string" && input.imageDataUrl.startsWith("data:image/")
      ? input.imageDataUrl
      : null;

  if (imageDataUrl && imageDataUrl.length > 4_500_000) {
    throw new Error("Uploaded image exceeds 3MB limit.");
  }

  const config: DtmfFlowConfig = {
    flowName: String(input.flowName || DEFAULT_DTMF_FLOW.flowName).trim(),
    greetingText: String(input.greetingText || DEFAULT_DTMF_FLOW.greetingText).trim(),
    scriptContent: String(input.scriptContent ?? "").trim(),
    imageDataUrl,
    imageName: imageDataUrl ? String(input.imageName || "ivr-content-image") : null,
    options,
    waitSeconds: Math.min(300, Math.max(5, Number(input.waitSeconds || 15))),
    noResponseMessage: String(input.noResponseMessage || "No Response").trim(),
    updatedBy: String(input.updatedBy || "Admin IVR").trim(),
    updatedAt: new Date().toISOString(),
  };

  await sql`
    INSERT INTO app_settings (key, value, updated_at)
    VALUES (${SETTINGS_KEY}, ${JSON.stringify(config)}::jsonb, CURRENT_TIMESTAMP)
    ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP;
  `;

  return config;
}
