import { neon } from "@neondatabase/serverless";
import { normalizePhoneNumber } from "./phone";

export interface LeadRecord {
  id?: number;
  lead_code?: string;
  customer_id?: number;
  name?: string;
  phone?: string;
  normalized_phone?: string;
  email?: string;
  address?: string;
  preferred_day?: string;
  preferred_time?: string;
  meeting_topic?: string;
  summary?: string;
  language?: string;
  source?: string;
  interested_service?: string;
  selected_button?: string;
  lead_status?: string;
  assigned_executive_id?: number;
  assigned_at?: string;
  created_at?: string;
  updated_at?: string;
}

export type CallStatus =
  | "Pending"
  | "Initiating"
  | "Ringing"
  | "Answered"
  | "Completed"
  | "Failed"
  | "No Answer";

export type LeadStatus =
  | "New Lead"
  | "Assigned"
  | "Contacted"
  | "Interested"
  | "Follow-up Pending"
  | "Converted"
  | "Not Interested"
  | "Lost";

/**
 * Gets active Neon Database connection client
 */
export function getDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.includes("your_neon_db_url")) {
    return null;
  }
  return neon(connectionString);
}

let schemaInitPromise: Promise<void> | null = null;

/**
 * Auto-creates the leads table in Neon PostgreSQL if it doesn't exist
 * (Preserved for existing IVR / Voice Receptionist compatibility)
 */
export async function initDb() {
  const sql = getDb();
  if (!sql) return;

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS leads (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255),
        phone VARCHAR(50),
        email VARCHAR(255),
        address TEXT,
        preferred_day VARCHAR(50),
        preferred_time VARCHAR(50),
        meeting_topic TEXT,
        summary TEXT,
        language VARCHAR(50),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `;
  } catch (error) {
    console.error("Neon DB Table Init Warning:", error);
  }
}

/**
 * Initializes and migrates the full Outbound Calling + Sales Executive schema idempotently.
 */
export async function ensureSchema(): Promise<ReturnType<typeof getDb>> {
  const sql = getDb();
  if (!sql) return null;

  if (!schemaInitPromise) {
    schemaInitPromise = runSchemaMigrations(sql).catch((err) => {
      schemaInitPromise = null;
      console.error("Schema migration error:", err);
      throw err;
    });
  }

  await schemaInitPromise;
  return sql;
}

async function runSchemaMigrations(sql: NonNullable<ReturnType<typeof getDb>>) {
  await initDb();

  await sql`
    CREATE TABLE IF NOT EXISTS customers (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      phone VARCHAR(32) NOT NULL,
      normalized_phone VARCHAR(32) NOT NULL UNIQUE,
      email VARCHAR(255),
      company VARCHAR(255),
      source VARCHAR(50) NOT NULL DEFAULT 'manual',
      consent_verified BOOLEAN NOT NULL DEFAULT true,
      dnd_status BOOLEAN NOT NULL DEFAULT false,
      tags TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS sales_executives (
      id SERIAL PRIMARY KEY,
      executive_code VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      phone VARCHAR(32) NOT NULL,
      normalized_phone VARCHAR(32) NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'executive',
      is_active BOOLEAN NOT NULL DEFAULT true,
      auto_assign_enabled BOOLEAN NOT NULL DEFAULT true,
      last_assigned_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;

  // Extend existing leads table safely without altering existing IVR columns
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS lead_code VARCHAR(32);`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL;`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS normalized_phone VARCHAR(32);`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'inbound_ivr';`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS interested_service VARCHAR(120);`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS selected_button VARCHAR(16);`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS lead_status VARCHAR(40) DEFAULT 'New Lead';`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS assigned_executive_id INTEGER REFERENCES sales_executives(id) ON DELETE SET NULL;`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ;`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;`;

  await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_lead_code_unique ON leads (lead_code) WHERE lead_code IS NOT NULL;`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_customer_id_unique ON leads (customer_id) WHERE customer_id IS NOT NULL;`;
  await sql`CREATE INDEX IF NOT EXISTS idx_leads_assigned_exec ON leads (assigned_executive_id);`;
  await sql`CREATE INDEX IF NOT EXISTS idx_leads_status ON leads (lead_status);`;

  // Backfill lead_code for any pre-existing rows in leads
  await sql`
    UPDATE leads
    SET lead_code = 'LEAD-' || LPAD(id::text, 3, '0')
    WHERE lead_code IS NULL;
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS outbound_campaigns (
      id SERIAL PRIMARY KEY,
      campaign_code VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      assistant_id VARCHAR(120) NOT NULL,
      caller_number VARCHAR(32) NOT NULL,
      concurrency INTEGER NOT NULL DEFAULT 2,
      max_retries INTEGER NOT NULL DEFAULT 2,
      retry_delay_seconds INTEGER NOT NULL DEFAULT 60,
      status VARCHAR(32) NOT NULL DEFAULT 'Draft',
      auto_assign_leads BOOLEAN NOT NULL DEFAULT true,
      created_by VARCHAR(255),
      started_at TIMESTAMPTZ,
      completed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS campaign_contacts (
      id SERIAL PRIMARY KEY,
      campaign_id INTEGER NOT NULL REFERENCES outbound_campaigns(id) ON DELETE CASCADE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      status VARCHAR(32) NOT NULL DEFAULT 'Pending',
      attempt_count INTEGER NOT NULL DEFAULT 0,
      last_attempt_at TIMESTAMPTZ,
      next_retry_at TIMESTAMPTZ,
      last_error TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (campaign_id, customer_id)
    );
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_campaign_contacts_status ON campaign_contacts (campaign_id, status);`;

  await sql`
    CREATE TABLE IF NOT EXISTS call_records (
      id SERIAL PRIMARY KEY,
      call_type VARCHAR(32) NOT NULL,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      campaign_id INTEGER REFERENCES outbound_campaigns(id) ON DELETE SET NULL,
      campaign_contact_id INTEGER REFERENCES campaign_contacts(id) ON DELETE SET NULL,
      sales_executive_id INTEGER REFERENCES sales_executives(id) ON DELETE SET NULL,
      provider VARCHAR(32) NOT NULL,
      provider_call_id VARCHAR(160) UNIQUE,
      assistant_id VARCHAR(120),
      from_number VARCHAR(32),
      to_number VARCHAR(32),
      call_status VARCHAR(32) NOT NULL DEFAULT 'Pending',
      ended_reason VARCHAR(120),
      started_at TIMESTAMPTZ,
      answered_at TIMESTAMPTZ,
      ended_at TIMESTAMPTZ,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      recording_url TEXT,
      transcript TEXT,
      summary TEXT,
      raw_metadata JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_call_records_lead ON call_records (lead_id, created_at DESC);`;
  await sql`CREATE INDEX IF NOT EXISTS idx_call_records_customer ON call_records (customer_id, created_at DESC);`;
  await sql`CREATE INDEX IF NOT EXISTS idx_call_records_campaign ON call_records (campaign_id, call_status);`;
  await sql`CREATE INDEX IF NOT EXISTS idx_call_records_exec ON call_records (sales_executive_id, created_at DESC);`;

  await sql`
    CREATE TABLE IF NOT EXISTS call_responses (
      id SERIAL PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      campaign_id INTEGER REFERENCES outbound_campaigns(id) ON DELETE SET NULL,
      call_record_id INTEGER NOT NULL UNIQUE REFERENCES call_records(id) ON DELETE CASCADE,
      vapi_call_id VARCHAR(160) NOT NULL,
      assistant_id VARCHAR(120) NOT NULL,
      customer_name VARCHAR(255),
      phone_number VARCHAR(32) NOT NULL,
      selected_button VARCHAR(16),
      interested_service VARCHAR(120) NOT NULL,
      input_source VARCHAR(32) NOT NULL DEFAULT 'dtmf',
      call_status VARCHAR(32) NOT NULL,
      call_start_time TIMESTAMPTZ,
      call_end_time TIMESTAMPTZ,
      call_duration INTEGER NOT NULL DEFAULT 0,
      recording_url TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_call_responses_lead ON call_responses (lead_id);`;
  await sql`CREATE INDEX IF NOT EXISTS idx_call_responses_service ON call_responses (interested_service);`;

  await sql`
    CREATE TABLE IF NOT EXISTS lead_assignments (
      id SERIAL PRIMARY KEY,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      executive_id INTEGER NOT NULL REFERENCES sales_executives(id) ON DELETE CASCADE,
      previous_executive_id INTEGER REFERENCES sales_executives(id) ON DELETE SET NULL,
      assignment_mode VARCHAR(32) NOT NULL DEFAULT 'manual',
      assigned_by VARCHAR(255),
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_lead_assignments_lead ON lead_assignments (lead_id, created_at DESC);`;

  await sql`
    CREATE TABLE IF NOT EXISTS follow_up_notes (
      id SERIAL PRIMARY KEY,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      executive_id INTEGER REFERENCES sales_executives(id) ON DELETE SET NULL,
      call_record_id INTEGER REFERENCES call_records(id) ON DELETE SET NULL,
      lead_status VARCHAR(40),
      note TEXT NOT NULL,
      next_follow_up_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_follow_up_notes_lead ON follow_up_notes (lead_id, created_at DESC);`;

  await sql`
    CREATE TABLE IF NOT EXISTS call_recordings (
      id SERIAL PRIMARY KEY,
      call_record_id INTEGER NOT NULL REFERENCES call_records(id) ON DELETE CASCADE,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      provider VARCHAR(32) NOT NULL,
      provider_call_id VARCHAR(160),
      recording_url TEXT NOT NULL,
      stereo_recording_url TEXT,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      is_permitted BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (call_record_id, recording_url)
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS webhook_events (
      id SERIAL PRIMARY KEY,
      provider VARCHAR(32) NOT NULL,
      event_key VARCHAR(255) NOT NULL UNIQUE,
      event_type VARCHAR(100) NOT NULL,
      provider_call_id VARCHAR(160),
      payload JSONB NOT NULL,
      processed BOOLEAN NOT NULL DEFAULT false,
      processing_error TEXT,
      received_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_webhook_events_call ON webhook_events (provider, provider_call_id);`;

  await sql`
    CREATE TABLE IF NOT EXISTS app_settings (
      key VARCHAR(100) PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;
}

/**
 * Ensures a canonical customer row AND canonical Lead ID exist for a phone number.
 * Guarantees we never duplicate customers or split a customer across multiple Lead IDs.
 */
export async function ensureCustomerAndLead(input: {
  name: string;
  phone: string;
  email?: string | null;
  company?: string | null;
  source?: string;
  consentVerified?: boolean;
  tags?: string | null;
}): Promise<{ customer: any; lead: any; createdCustomer: boolean }> {
  const sql = await ensureSchema();
  if (!sql) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const normalized = normalizePhoneNumber(input.phone);
  if (!normalized) {
    throw new Error(`Invalid phone number: ${input.phone}`);
  }

  const cleanName = input.name.trim() || "Customer";
  const cleanEmail = input.email?.trim() || null;
  const cleanCompany = input.company?.trim() || null;
  const source = input.source || "manual";
  const consentVerified = input.consentVerified ?? true;
  const tags = input.tags?.trim() || null;

  const existingCustomers = await sql`
    SELECT * FROM customers WHERE normalized_phone = ${normalized} LIMIT 1;
  `;

  let customer = existingCustomers[0];
  let createdCustomer = false;

  if (!customer) {
    const inserted = await sql`
      INSERT INTO customers (name, phone, normalized_phone, email, company, source, consent_verified, tags)
      VALUES (${cleanName}, ${input.phone.trim()}, ${normalized}, ${cleanEmail}, ${cleanCompany}, ${source}, ${consentVerified}, ${tags})
      RETURNING *;
    `;
    customer = inserted[0];
    createdCustomer = true;
  }

  // Find canonical lead by customer_id first, or normalized_phone
  let existingLeads = await sql`
    SELECT * FROM leads WHERE customer_id = ${customer.id} LIMIT 1;
  `;
  if (!existingLeads[0]) {
    existingLeads = await sql`
      SELECT * FROM leads WHERE normalized_phone = ${normalized} ORDER BY id ASC LIMIT 1;
    `;
  }

  let lead = existingLeads[0];
  if (!lead) {
    const insertedLead = await sql`
      INSERT INTO leads (name, phone, normalized_phone, email, customer_id, source, lead_status)
      VALUES (${customer.name}, ${customer.phone}, ${normalized}, ${customer.email}, ${customer.id}, ${source}, 'New Lead')
      RETURNING *;
    `;
    const newId = insertedLead[0].id;
    const leadCode = `LEAD-${String(newId).padStart(3, "0")}`;
    const updatedLead = await sql`
      UPDATE leads
      SET lead_code = ${leadCode}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ${newId}
      RETURNING *;
    `;
    lead = updatedLead[0];
  } else if (!lead.customer_id || !lead.lead_code) {
    const leadCode = lead.lead_code || `LEAD-${String(lead.id).padStart(3, "0")}`;
    const updatedLead = await sql`
      UPDATE leads
      SET customer_id = COALESCE(customer_id, ${customer.id}),
          normalized_phone = COALESCE(normalized_phone, ${normalized}),
          lead_code = COALESCE(lead_code, ${leadCode}),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${lead.id}
      RETURNING *;
    `;
    lead = updatedLead[0];
  }

  return { customer, lead, createdCustomer };
}

/**
 * Saves an extracted lead & conversation appointment to Neon PostgreSQL
 * (Preserved for existing IVR / Voice Receptionist compatibility)
 */
export async function saveLeadToNeon(lead: LeadRecord) {
  const sql = await ensureSchema();
  if (!sql) return null;

  const cleanVal = (val?: string) =>
    val && val !== "null" && val !== "undefined" && val.trim() !== "" ? val.trim() : null;

  const name = cleanVal(lead.name);
  const phone = cleanVal(lead.phone);
  const email = cleanVal(lead.email);
  const address = cleanVal(lead.address);
  const preferred_day = cleanVal(lead.preferred_day);
  const preferred_time = cleanVal(lead.preferred_time);
  const meeting_topic = cleanVal(lead.meeting_topic);
  const summary = cleanVal(lead.summary);
  const language = cleanVal(lead.language) || "English";

  const hasLeadData = Boolean(name || phone || email || preferred_day || preferred_time || meeting_topic);
  if (!hasLeadData) {
    console.log("Skipping Neon DB save: No caller details captured yet.");
    return null;
  }

  try {
    const normalizedPhone = phone ? normalizePhoneNumber(phone) : null;

    if (normalizedPhone) {
      const { customer, lead: canonicalLead } = await ensureCustomerAndLead({
        name: name || "Inbound Caller",
        phone: phone!,
        email,
        source: "inbound_ivr",
      });

      const updated = await sql`
        UPDATE leads
        SET
          name = COALESCE(${name}, name),
          email = COALESCE(${email}, email),
          address = COALESCE(${address}, address),
          preferred_day = COALESCE(${preferred_day}, preferred_day),
          preferred_time = COALESCE(${preferred_time}, preferred_time),
          meeting_topic = COALESCE(${meeting_topic}, meeting_topic),
          interested_service = COALESCE(interested_service, ${meeting_topic}),
          summary = COALESCE(${summary}, summary),
          language = COALESCE(${language}, language),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ${canonicalLead.id}
        RETURNING *;
      `;

      const savedLead = updated[0];
      if (savedLead && !savedLead.assigned_executive_id) {
        const settingRows = await sql`
          SELECT value FROM app_settings WHERE key = 'auto_assign_leads' LIMIT 1;
        `;
        const autoEnabled = Boolean(settingRows[0]?.value?.enabled ?? true);
        if (autoEnabled) {
          const execRows = await sql`
            SELECT id FROM sales_executives
            WHERE role = 'executive' AND is_active = true AND auto_assign_enabled = true
            ORDER BY last_assigned_at ASC NULLS FIRST, id ASC
            LIMIT 1;
          `;
          if (execRows[0]) {
            const execId = execRows[0].id;
            const assignedRows = await sql`
              UPDATE leads
              SET assigned_executive_id = ${execId},
                  assigned_at = CURRENT_TIMESTAMP,
                  lead_status = CASE
                    WHEN lead_status IN ('New Lead', 'Interested') OR lead_status IS NULL THEN 'Assigned'
                    ELSE lead_status
                  END,
                  updated_at = CURRENT_TIMESTAMP
              WHERE id = ${savedLead.id}
              RETURNING *;
            `;
            await sql`
              UPDATE sales_executives SET last_assigned_at = CURRENT_TIMESTAMP WHERE id = ${execId};
            `;
            await sql`
              INSERT INTO lead_assignments (
                lead_id, customer_id, executive_id, assignment_mode, assigned_by, notes
              ) VALUES (
                ${savedLead.id}, ${customer.id}, ${execId}, 'auto', 'ai_voice_agent',
                'Automatically sent from AI Voice Agent conversation'
              );
            `;
            return assignedRows[0] || savedLead;
          }
        }
      }

      return savedLead;
    }

    const result = await sql`
      INSERT INTO leads (
        name, phone, email, address, preferred_day, preferred_time, meeting_topic, summary, language, source, lead_status
      ) VALUES (
        ${name},
        ${phone},
        ${email},
        ${address},
        ${preferred_day},
        ${preferred_time},
        ${meeting_topic},
        ${summary},
        ${language},
        'inbound_ivr',
        'New Lead'
      )
      RETURNING *;
    `;

    const inserted = result[0];
    if (inserted && !inserted.lead_code) {
      const leadCode = `LEAD-${String(inserted.id).padStart(3, "0")}`;
      const withCode = await sql`
        UPDATE leads SET lead_code = ${leadCode} WHERE id = ${inserted.id} RETURNING *;
      `;
      return withCode[0];
    }

    return inserted;
  } catch (error) {
    console.error("Failed to save lead to Neon DB:", error);
    return null;
  }
}

/**
 * Fetches all recent leads & appointments from Neon PostgreSQL
 */
export async function getLeadsFromNeon() {
  const sql = await ensureSchema();
  if (!sql) return [];

  try {
    const rows = await sql`
      SELECT * FROM leads ORDER BY created_at DESC LIMIT 50;
    `;
    return rows;
  } catch (error) {
    console.error("Failed to fetch leads from Neon DB:", error);
    return [];
  }
}
