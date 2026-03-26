import { NextRequest, NextResponse } from "next/server";
import { getLeadById, saveLead, getSettings, getAllRules } from "@/lib/store";
import { enrichContact } from "@/lib/zoominfo";
import { applyTerritoryRules } from "@/lib/territory";

export async function POST(req: NextRequest) {
  const { leadId } = await req.json().catch(() => ({}));
  if (!leadId) {
    return NextResponse.json({ ok: false, error: "leadId is required" }, { status: 400 });
  }

  const lead = getLeadById(leadId);
  if (!lead) {
    return NextResponse.json({ ok: false, error: "Lead not found" }, { status: 404 });
  }

  const settings = getSettings();
  const config = {
    mockMode: settings.mockMode,
    clientId: settings.zoomInfoClientId,
    username: settings.zoomInfoUsername,
    privateKey: settings.zoomInfoPrivateKey,
  };

  try {
    const result = await enrichContact(
      {
        email: lead.email,
        firstName: lead.firstName,
        lastName: lead.lastName,
        company: lead.company,
        website: lead.website,
      },
      config
    );

    const now = new Date().toISOString();
    const enrichedLead = {
      ...lead,
      enrichedContact: result.contact || lead.enrichedContact,
      enrichedCompany: result.company || lead.enrichedCompany,
      enrichment: {
        status: (result.contactFound || result.companyFound
          ? result.contactFound && result.companyFound
            ? "enriched"
            : "partial"
          : "not_found") as "enriched" | "partial" | "not_found",
        enrichedAt: now,
        contactFound: result.contactFound,
        companyFound: result.companyFound,
      },
      updatedAt: now,
    };

    // Re-apply territory rules after enrichment
    const rules = getAllRules();
    const territory = applyTerritoryRules(enrichedLead, rules);
    if (territory) enrichedLead.territory = territory;

    saveLead(enrichedLead);
    return NextResponse.json({ ok: true, data: enrichedLead });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Enrichment failed";
    const failedLead = {
      ...lead,
      enrichment: {
        ...lead.enrichment,
        status: "error" as const,
        errorMessage: msg,
      },
      updatedAt: new Date().toISOString(),
    };
    saveLead(failedLead);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
