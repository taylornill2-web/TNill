import { NextRequest, NextResponse } from "next/server";
import { saveLeads, saveBatch, getAllRules } from "@/lib/store";
import { applyTerritoryRules } from "@/lib/territory";
import { v4 as uuidv4 } from "uuid";
import type { Lead, LeadSourceType, LeadImportRecord } from "@/lib/types";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const {
    sourceType,
    sourceName,
    sourceDate,
    fileName,
    rows,
  }: {
    sourceType: LeadSourceType;
    sourceName: string;
    sourceDate: string;
    fileName: string;
    rows: LeadImportRecord[];
  } = body;

  if (!sourceType || !sourceName || !sourceDate || !rows?.length) {
    return NextResponse.json(
      { ok: false, error: "sourceType, sourceName, sourceDate, and rows are required" },
      { status: 400 }
    );
  }

  const batchId = uuidv4();
  const now = new Date().toISOString();
  const rules = getAllRules();

  const leads: Lead[] = rows.map((row) => {
    const lead: Lead = {
      id: uuidv4(),
      sourceType,
      sourceName,
      sourceDate,
      importedAt: now,
      importBatchId: batchId,
      firstName: row.firstName?.trim() || "",
      lastName: row.lastName?.trim() || "",
      email: row.email?.trim().toLowerCase() || "",
      phone: row.phone?.trim(),
      title: row.title?.trim(),
      company: row.company?.trim(),
      website: row.website?.trim(),
      city: row.city?.trim(),
      state: row.state?.trim(),
      country: row.country?.trim(),
      linkedIn: row.linkedIn?.trim(),
      enrichment: {
        status: "pending",
        contactFound: false,
        companyFound: false,
      },
      tags: [],
      notes: row.notes?.trim(),
      updatedAt: now,
    };

    // Apply territory rules immediately using raw data
    const territory = applyTerritoryRules(lead, rules);
    if (territory) lead.territory = territory;

    return lead;
  });

  // Deduplicate by email within this batch
  const seen = new Set<string>();
  const deduped = leads.filter((l) => {
    if (!l.email || seen.has(l.email)) return false;
    seen.add(l.email);
    return true;
  });

  saveLeads(deduped);
  saveBatch({
    id: batchId,
    sourceType,
    sourceName,
    sourceDate,
    fileName: fileName || "upload",
    totalRows: rows.length,
    importedAt: now,
    leadIds: deduped.map((l) => l.id),
  });

  return NextResponse.json({
    ok: true,
    batchId,
    imported: deduped.length,
    skippedDuplicates: rows.length - deduped.length,
  });
}
