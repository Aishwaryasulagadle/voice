import { NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { getExotelConfigStatus } from "@/lib/exotel";
import { handleApiError } from "@/lib/apiHelper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireSession("executive");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    // Strictly scoped: Sales executives only see leads assigned to them; admins can pass or see all if needed
    const leads =
      user.role === "admin"
        ? await sql`
            SELECT
              l.id AS lead_id,
              l.lead_code,
              l.customer_id,
              COALESCE(c.name, l.name) AS customer_name,
              COALESCE(c.phone, l.phone) AS customer_phone,
              COALESCE(c.normalized_phone, l.normalized_phone) AS normalized_phone,
              COALESCE(c.email, l.email) AS customer_email,
              l.selected_button,
              COALESCE(l.interested_service, l.meeting_topic) AS interested_service,
              l.meeting_topic,
              l.preferred_day,
              l.preferred_time,
              l.summary AS lead_summary,
              l.source,
              l.lead_status,
              l.assigned_executive_id,
              l.assigned_at,
              se.name AS assigned_executive_name,
              ai_call.call_status AS ai_call_status,
              ai_call.recording_url AS ai_recording_url,
              ai_call.created_at AS ai_call_date,
              ai_call.duration_seconds AS ai_call_duration,
              ai_call.summary AS ai_summary,
              ai_call.transcript AS ai_transcript
            FROM leads l
            JOIN customers c ON c.id = l.customer_id
            LEFT JOIN sales_executives se ON se.id = l.assigned_executive_id
            LEFT JOIN LATERAL (
              SELECT call_status, recording_url, created_at, duration_seconds, summary, transcript
              FROM call_records
              WHERE lead_id = l.id AND call_type = 'ai_outbound'
              ORDER BY created_at DESC
              LIMIT 1
            ) ai_call ON true
            WHERE l.assigned_executive_id IS NOT NULL
            ORDER BY l.assigned_at DESC NULLS LAST, l.id DESC;
          `
        : await sql`
            SELECT
              l.id AS lead_id,
              l.lead_code,
              l.customer_id,
              COALESCE(c.name, l.name) AS customer_name,
              COALESCE(c.phone, l.phone) AS customer_phone,
              COALESCE(c.normalized_phone, l.normalized_phone) AS normalized_phone,
              COALESCE(c.email, l.email) AS customer_email,
              l.selected_button,
              COALESCE(l.interested_service, l.meeting_topic) AS interested_service,
              l.meeting_topic,
              l.preferred_day,
              l.preferred_time,
              l.summary AS lead_summary,
              l.source,
              l.lead_status,
              l.assigned_executive_id,
              l.assigned_at,
              se.name AS assigned_executive_name,
              ai_call.call_status AS ai_call_status,
              ai_call.recording_url AS ai_recording_url,
              ai_call.created_at AS ai_call_date,
              ai_call.duration_seconds AS ai_call_duration,
              ai_call.summary AS ai_summary,
              ai_call.transcript AS ai_transcript
            FROM leads l
            JOIN customers c ON c.id = l.customer_id
            LEFT JOIN sales_executives se ON se.id = l.assigned_executive_id
            LEFT JOIN LATERAL (
              SELECT call_status, recording_url, created_at, duration_seconds, summary, transcript
              FROM call_records
              WHERE lead_id = l.id AND call_type = 'ai_outbound'
              ORDER BY created_at DESC
              LIMIT 1
            ) ai_call ON true
            WHERE l.assigned_executive_id = ${user.id}
            ORDER BY l.assigned_at DESC NULLS LAST, l.id DESC;
          `;

    const leadIds = leads.map((l: any) => l.lead_id);
    let execCalls: any[] = [];
    let notes: any[] = [];
    let recordings: any[] = [];

    if (leadIds.length > 0) {
      [execCalls, notes, recordings] = await Promise.all([
        sql`
          SELECT
            cr.*,
            se.name AS executive_name
          FROM call_records cr
          LEFT JOIN sales_executives se ON se.id = cr.sales_executive_id
          WHERE cr.lead_id = ANY(${leadIds})
          ORDER BY cr.created_at DESC;
        `,
        sql`
          SELECT
            fn.*,
            se.name AS executive_name
          FROM follow_up_notes fn
          LEFT JOIN sales_executives se ON se.id = fn.executive_id
          WHERE fn.lead_id = ANY(${leadIds})
          ORDER BY fn.created_at DESC;
        `,
        sql`
          SELECT * FROM call_recordings
          WHERE lead_id = ANY(${leadIds})
          ORDER BY created_at DESC;
        `,
      ]);
    }

    const enriched = leads.map((lead: any) => ({
      ...lead,
      callHistory: execCalls.filter((c: any) => c.lead_id === lead.lead_id),
      followUpNotes: notes.filter((n: any) => n.lead_id === lead.lead_id),
      recordings: recordings.filter((r: any) => r.lead_id === lead.lead_id),
    }));

    return NextResponse.json({
      executive: user,
      leads: enriched,
      exotelConfig: getExotelConfigStatus(),
    });
  } catch (err) {
    return handleApiError(err, "GET /api/executive/leads");
  }
}
