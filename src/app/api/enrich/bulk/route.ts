import { NextRequest, NextResponse } from "next/server";
import { getAllLeads, saveLead, getSettings, getAllRules } from "@/lib/store";
import { enrichContact } from "@/lib/zoominfo";
import { applyTerritoryRules } from "@/lib/territory";
import type { Lead } from "@/lib/types";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  // ids: specific lead IDs to enrich, or omit to enrich all pending/error leads
  const { ids, reEnrichAll }: { ids?: string[]; reEnrichAll?: boolean } = body;

  const settings = getSettings();
  const config = {
    mockMode: settings.mockMode,
    clientId: settings.zoomInfoClientId,
    username: settings.zoomInfoUsername,
    privateKey: settings.zoomInfoPrivateKey,
  };

  let leads = getAllLeads();
  if (ids && ids.length > 0) {
    const idSet = new Set(ids);
    leads = leads.filter((l) => idSet.has(l.id));
  } else if (!reEnrichAll) {
    // Only process pending or errored leads
    leads = leads.filter(
      (l) => l.enrichment.status === "pending" || l.enrichment.status === "error"
    );
  }

  const rules = getAllRules();
  const results = { enriched: 0, partial: 0, not_found: 0, error: 0 };

  for (const lead of leads) {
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
      const status =
        result.contactFound || result.companyFound
          ? result.contactFound && result.companyFound
            ? "enriched"
            : "partial"
          : "not_found";

      const enrichedLead: Lead = {
        ...lead,
        enrichedContact: result.contact || lead.enrichedContact,
        enrichedCompany: result.company || lead.enrichedCompany,
        enrichment: {
          status,
          enrichedAt: now,
          contactFound: result.contactFound,
          companyFound: result.companyFound,
        },
        updatedAt: now,
      };

      const territory = applyTerritoryRules(enrichedLead, rules);
      if (territory) enrichedLead.territory = territory;

      saveLead(enrichedLead);
      results[status]++;
    } catch {
      const failedLead: Lead = {
        ...lead,
        enrichment: {
          ...lead.enrichment,
          status: "error",
          errorMessage: "Bulk enrichment error",
        },
        updatedAt: new Date().toISOString(),
      };
      saveLead(failedLead);
      results.error++;
    }
  }

  return NextResponse.json({ ok: true, results, total: leads.length });
}
