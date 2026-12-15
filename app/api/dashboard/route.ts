import { NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { getActiveDtmfFlow } from "@/lib/dtmfFlow";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const [callAgg, respAgg, leadAgg, recentCalls, campaigns, executives, dtmfFlow] =
      await Promise.all([
        sql`
          SELECT
            (SELECT COUNT(*)::int FROM customers) AS total_customers,
            COUNT(*) FILTER (WHERE call_type = 'ai_outbound')::int AS total_ai_calls,
            COUNT(*) FILTER (WHERE call_type = 'ai_outbound' AND call_status IN ('Answered', 'Completed'))::int AS answered_calls,
            COUNT(*) FILTER (WHERE call_type = 'ai_outbound' AND call_status = 'Completed')::int AS completed_calls,
            COUNT(*) FILTER (WHERE call_type = 'ai_outbound' AND call_status = 'Failed')::int AS failed_calls,
            COUNT(*) FILTER (WHERE call_type = 'ai_outbound' AND call_status = 'No Answer')::int AS no_answer_calls,
            COUNT(*) FILTER (WHERE call_type = 'executive_outbound')::int AS total_exec_calls
          FROM call_records;
        `,
        sql`
          SELECT
            COUNT(*) FILTER (WHERE selected_button = '1')::int AS press_1,
            COUNT(*) FILTER (WHERE selected_button = '2')::int AS press_2,
            COUNT(*) FILTER (WHERE selected_button IS NULL)::int AS no_response
          FROM call_responses;
        `,
        sql`
          SELECT
            COUNT(*) FILTER (WHERE customer_id IS NOT NULL)::int AS total_leads,
            COUNT(*) FILTER (WHERE customer_id IS NOT NULL AND selected_button IS NOT NULL)::int AS interested_leads,
            COUNT(*) FILTER (WHERE customer_id IS NOT NULL AND selected_button IS NOT NULL AND assigned_executive_id IS NULL)::int AS unassigned_interested,
            COUNT(*) FILTER (WHERE customer_id IS NOT NULL AND assigned_executive_id IS NOT NULL)::int AS assigned_leads,
            COUNT(*) FILTER (WHERE customer_id IS NOT NULL AND lead_status = 'Contacted')::int AS contacted_leads,
            COUNT(*) FILTER (WHERE customer_id IS NOT NULL AND lead_status = 'Converted')::int AS converted_leads,
            COUNT(*) FILTER (WHERE customer_id IS NOT NULL AND lead_status IN ('Not Interested', 'Lost'))::int AS lost_leads
          FROM leads;
        `,
        sql`
          SELECT
            cr.id,
            cr.call_status,
            cr.duration_seconds,
            cr.created_at,
            c.name AS customer_name,
            c.normalized_phone,
            l.lead_code,
            resp.selected_button,
            COALESCE(resp.interested_service, 'No Response') AS interested_service
          FROM call_records cr
          JOIN customers c ON c.id = cr.customer_id
          JOIN leads l ON l.id = cr.lead_id
          LEFT JOIN call_responses resp ON resp.call_record_id = cr.id
          WHERE cr.call_type = 'ai_outbound'
          ORDER BY cr.created_at DESC
          LIMIT 8;
        `,
        sql`
          SELECT
            oc.id,
            oc.campaign_code,
            oc.name,
            oc.status,
            oc.concurrency,
            oc.created_at,
            COUNT(cc.id)::int AS total_contacts,
            COUNT(*) FILTER (WHERE cc.status = 'Completed')::int AS completed_count
          FROM outbound_campaigns oc
          LEFT JOIN campaign_contacts cc ON cc.campaign_id = oc.id
          GROUP BY oc.id
          ORDER BY oc.created_at DESC
          LIMIT 5;
        `,
        sql`
          SELECT
            se.id,
            se.executive_code,
            se.name,
            se.is_active,
            COUNT(DISTINCT l.id)::int AS assigned_leads,
            COUNT(DISTINCT l.id) FILTER (WHERE l.lead_status = 'Converted')::int AS converted_leads,
            COUNT(DISTINCT cr.id)::int AS calls_made
          FROM sales_executives se
          LEFT JOIN leads l ON l.assigned_executive_id = se.id
          LEFT JOIN call_records cr ON cr.sales_executive_id = se.id AND cr.call_type = 'executive_outbound'
          WHERE se.role = 'executive'
          GROUP BY se.id
          ORDER BY converted_leads DESC, assigned_leads DESC
          LIMIT 5;
        `,
        getActiveDtmfFlow(),
      ]);

    return NextResponse.json({
      calling: callAgg[0] || {},
      responses: respAgg[0] || {},
      leads: leadAgg[0] || {},
      recentCalls,
      campaigns,
      executives,
      dtmfFlow: {
        flowName: dtmfFlow.flowName,
        waitSeconds: dtmfFlow.waitSeconds,
        updatedBy: dtmfFlow.updatedBy,
        updatedAt: dtmfFlow.updatedAt,
        options: dtmfFlow.options.filter((o) => o.enabled),
      },
    });
  } catch (err: any) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json({ error: err?.message || "Failed to load dashboard" }, { status: 500 });
  }
}
