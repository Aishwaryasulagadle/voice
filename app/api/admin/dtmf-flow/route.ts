import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { DEFAULT_DTMF_FLOW, getActiveDtmfFlow, saveDtmfFlow } from "@/lib/dtmfFlow";
import { handleApiError } from "@/lib/apiHelper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSession("admin");
    const flow = await getActiveDtmfFlow();
    return NextResponse.json({ flow });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/dtmf-flow");
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireSession("admin");
    const body = await req.json();
    const saved = await saveDtmfFlow({
      ...(body || {}),
      updatedBy: `${admin.name} (${admin.email})`,
    });
    return NextResponse.json({ success: true, flow: saved });
  } catch (err) {
    return handleApiError(err, "PUT /api/admin/dtmf-flow");
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireSession("admin");
    const body = await req.json().catch(() => ({}));
    if (body?.action === "reset") {
      const saved = await saveDtmfFlow({
        ...DEFAULT_DTMF_FLOW,
        updatedBy: `${admin.name} (${admin.email})`,
      });
      return NextResponse.json({ success: true, flow: saved });
    }
    const saved = await saveDtmfFlow({
      ...(body || {}),
      updatedBy: `${admin.name} (${admin.email})`,
    });
    return NextResponse.json({ success: true, flow: saved });
  } catch (err) {
    return handleApiError(err, "POST /api/admin/dtmf-flow");
  }
}
