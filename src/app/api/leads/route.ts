import { NextRequest, NextResponse } from "next/server";
import { getAllLeads, deleteLead, getAllRules, saveLeads } from "@/lib/store";
import { tagLeads } from "@/lib/territory";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.toLowerCase() || "";
  const sourceType = searchParams.get("sourceType") || "";
  const enrichmentStatus = searchParams.get("enrichmentStatus") || "";
  const owner = searchParams.get("owner") || "";
  const batchId = searchParams.get("batchId") || "";
  const page = parseInt(searchParams.get("page") || "1", 10);
  const pageSize = parseInt(searchParams.get("pageSize") || "50", 10);

  let leads = getAllLeads();

  if (q) {
    leads = leads.filter(
      (l) =>
        l.firstName.toLowerCase().includes(q) ||
        l.lastName.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        (l.company || "").toLowerCase().includes(q) ||
        (l.enrichedCompany?.name || "").toLowerCase().includes(q)
    );
  }
  if (sourceType) leads = leads.filter((l) => l.sourceType === sourceType);
  if (enrichmentStatus) leads = leads.filter((l) => l.enrichment.status === enrichmentStatus);
  if (owner) leads = leads.filter((l) => l.territory?.owner === owner);
  if (batchId) leads = leads.filter((l) => l.importBatchId === batchId);

  // Sort: newest first
  leads.sort((a, b) => new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime());

  const total = leads.length;
  const start = (page - 1) * pageSize;
  const paged = leads.slice(start, start + pageSize);

  return NextResponse.json({ ok: true, data: paged, total, page, pageSize });
}

// DELETE bulk — pass ?ids=id1,id2
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const ids = (searchParams.get("ids") || "").split(",").filter(Boolean);
  for (const id of ids) deleteLead(id);
  return NextResponse.json({ ok: true });
}

// POST: re-tag all leads with current territory rules
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  if (body.action === "retag") {
    const leads = getAllLeads();
    const rules = getAllRules();
    const tagged = tagLeads(leads, rules);
    saveLeads(tagged);
    return NextResponse.json({ ok: true, updated: tagged.length });
  }
  return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
}
