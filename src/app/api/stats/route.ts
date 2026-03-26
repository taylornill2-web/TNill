import { NextResponse } from "next/server";
import { getAllLeads, getAllBatches } from "@/lib/store";
import type { DashboardStats } from "@/lib/types";

export async function GET() {
  const leads = getAllLeads();
  const batches = getAllBatches();

  const stats: DashboardStats = {
    totalLeads: leads.length,
    enrichedLeads: leads.filter(
      (l) => l.enrichment.status === "enriched" || l.enrichment.status === "partial"
    ).length,
    pendingEnrichment: leads.filter((l) => l.enrichment.status === "pending").length,
    notFound: leads.filter((l) => l.enrichment.status === "not_found").length,
    withTerritory: leads.filter((l) => !!l.territory).length,
    withoutTerritory: leads.filter((l) => !l.territory).length,
    bySource: {},
    byOwner: {},
    byIndustry: {},
    recentBatches: batches
      .sort((a, b) => new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime())
      .slice(0, 5),
  };

  for (const lead of leads) {
    // By source
    const src = `${lead.sourceType}: ${lead.sourceName}`;
    stats.bySource[src] = (stats.bySource[src] || 0) + 1;

    // By owner
    if (lead.territory?.owner) {
      stats.byOwner[lead.territory.owner] = (stats.byOwner[lead.territory.owner] || 0) + 1;
    }

    // By industry
    const industry = lead.enrichedCompany?.industry;
    if (industry) {
      stats.byIndustry[industry] = (stats.byIndustry[industry] || 0) + 1;
    }
  }

  return NextResponse.json({ ok: true, data: stats });
}
