import { NextRequest, NextResponse } from "next/server";
import { getLeadById, saveLead, deleteLead } from "@/lib/store";

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const lead = getLeadById(params.id);
  if (!lead) return NextResponse.json({ ok: false, error: "Lead not found" }, { status: 404 });
  return NextResponse.json({ ok: true, data: lead });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const lead = getLeadById(params.id);
  if (!lead) return NextResponse.json({ ok: false, error: "Lead not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const updated = { ...lead, ...body, id: lead.id, updatedAt: new Date().toISOString() };
  saveLead(updated);
  return NextResponse.json({ ok: true, data: updated });
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  deleteLead(params.id);
  return NextResponse.json({ ok: true });
}
