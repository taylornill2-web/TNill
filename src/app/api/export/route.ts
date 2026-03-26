import { NextRequest, NextResponse } from "next/server";
import { getAllLeads } from "@/lib/store";

function escapeCsv(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const ids = searchParams.get("ids")?.split(",").filter(Boolean) || [];

  let leads = getAllLeads();
  if (ids.length > 0) {
    const idSet = new Set(ids);
    leads = leads.filter((l) => idSet.has(l.id));
  }

  const headers = [
    "First Name","Last Name","Email","Phone","Title","Company","Website",
    "City","State","Country",
    // Enriched Contact
    "ZI Contact ID","ZI Job Title","ZI Management Level","ZI Department",
    "ZI Direct Phone","ZI Mobile Phone","ZI LinkedIn",
    "ZI Contact City","ZI Contact State","ZI Contact Country",
    // Enriched Company
    "ZI Company ID","ZI Company Name","ZI Industry","ZI Sub-Industry",
    "ZI Employee Range","ZI Revenue Range","ZI Employee Count",
    "ZI HQ City","ZI HQ State","ZI HQ Country","ZI HQ Zip",
    "ZI Technologies","ZI Founded",
    // Territory
    "Territory Owner","Territory Owner Email","Territory Team","Territory Region","Territory Segment",
    "Territory Rule",
    // Meta
    "Source Type","Source Name","Source Date","Enrichment Status","Imported At",
    "Tags","Notes",
  ];

  const rows = leads.map((l) => [
    l.firstName, l.lastName, l.email, l.phone, l.title, l.company, l.website,
    l.city, l.state, l.country,
    l.enrichedContact?.ziContactId,
    l.enrichedContact?.jobTitle,
    l.enrichedContact?.managementLevel,
    l.enrichedContact?.department,
    l.enrichedContact?.phone,
    l.enrichedContact?.mobilePhone,
    l.enrichedContact?.linkedInUrl,
    l.enrichedContact?.city,
    l.enrichedContact?.state,
    l.enrichedContact?.country,
    l.enrichedCompany?.ziCompanyId,
    l.enrichedCompany?.name,
    l.enrichedCompany?.industry,
    l.enrichedCompany?.subIndustry,
    l.enrichedCompany?.employeeRange,
    l.enrichedCompany?.revenueRange,
    l.enrichedCompany?.employeeCount,
    l.enrichedCompany?.hqCity,
    l.enrichedCompany?.hqState,
    l.enrichedCompany?.hqCountry,
    l.enrichedCompany?.hqZip,
    (l.enrichedCompany?.technologies || []).join("; "),
    l.enrichedCompany?.founded,
    l.territory?.owner,
    l.territory?.ownerEmail,
    l.territory?.team,
    l.territory?.region,
    l.territory?.segment,
    l.territory?.ruleName,
    l.sourceType, l.sourceName, l.sourceDate,
    l.enrichment.status,
    l.importedAt,
    l.tags.join("; "),
    l.notes,
  ].map(escapeCsv));

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="leads_export_${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
