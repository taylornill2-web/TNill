import Link from "next/link";
import type { DashboardStats } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

async function getStats(): Promise<DashboardStats | null> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/api/stats`,
      { cache: "no-store" }
    );
    const json = await res.json();
    return json.ok ? json.data : null;
  } catch {
    return null;
  }
}

function StatCard({
  label,
  value,
  sub,
  color = "blue",
}: {
  label: string;
  value: number | string;
  sub?: string;
  color?: "blue" | "green" | "yellow" | "red" | "slate" | "purple";
}) {
  const colors = {
    blue: "text-blue-600",
    green: "text-emerald-600",
    yellow: "text-yellow-600",
    red: "text-red-600",
    slate: "text-slate-600",
    purple: "text-purple-600",
  };
  return (
    <div className="card p-5">
      <div className="text-sm text-slate-500 font-medium">{label}</div>
      <div className={`text-3xl font-bold mt-1 ${colors[color]}`}>{value}</div>
      {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
    </div>
  );
}

export default async function DashboardPage() {
  const stats = await getStats();

  if (!stats) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold text-slate-800 mb-2">Dashboard</h1>
        <div className="card p-8 text-center text-slate-500">
          <p className="mb-4">No data yet. Start by importing leads from an event or webinar.</p>
          <Link href="/import" className="btn-primary">
            Import Leads
          </Link>
        </div>
      </div>
    );
  }

  const enrichedPct =
    stats.totalLeads > 0
      ? Math.round((stats.enrichedLeads / stats.totalLeads) * 100)
      : 0;
  const taggedPct =
    stats.totalLeads > 0
      ? Math.round((stats.withTerritory / stats.totalLeads) * 100)
      : 0;

  const topOwners = Object.entries(stats.byOwner)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const topIndustries = Object.entries(stats.byIndustry)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const topSources = Object.entries(stats.bySource)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  return (
    <div className="p-8 space-y-8 max-w-7xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
          <p className="text-slate-500 text-sm mt-0.5">Lead enrichment and territory tagging overview</p>
        </div>
        <div className="flex gap-2">
          <Link href="/import" className="btn-primary">
            + Import Leads
          </Link>
          <Link href="/leads" className="btn-secondary">
            View All Leads
          </Link>
        </div>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard label="Total Leads" value={stats.totalLeads} color="slate" />
        <StatCard label="Enriched" value={stats.enrichedLeads} sub={`${enrichedPct}% of total`} color="green" />
        <StatCard label="Pending" value={stats.pendingEnrichment} color="yellow" />
        <StatCard label="Not Found" value={stats.notFound} color="red" />
        <StatCard label="With Territory" value={stats.withTerritory} sub={`${taggedPct}% tagged`} color="blue" />
        <StatCard label="Unassigned" value={stats.withoutTerritory} color="slate" />
      </div>

      {/* Enrichment progress */}
      {stats.totalLeads > 0 && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-slate-700">Enrichment Progress</h2>
            <span className="text-sm text-slate-500">{enrichedPct}% complete</span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-emerald-500 h-2.5 rounded-full transition-all"
              style={{ width: `${enrichedPct}%` }}
            />
          </div>
          {stats.pendingEnrichment > 0 && (
            <div className="mt-3 flex items-center gap-3">
              <span className="text-sm text-slate-500">
                {stats.pendingEnrichment} leads pending enrichment
              </span>
              <form action="/api/enrich/bulk" method="POST">
                <Link href="/leads?enrichmentStatus=pending" className="btn-primary text-xs py-1">
                  Enrich All Pending
                </Link>
              </form>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Territory by Owner */}
        <div className="card p-5">
          <h2 className="font-semibold text-slate-700 mb-4">Leads by Owner</h2>
          {topOwners.length === 0 ? (
            <p className="text-sm text-slate-400">No territory assignments yet.</p>
          ) : (
            <ul className="space-y-2">
              {topOwners.map(([owner, count]) => (
                <li key={owner} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 truncate">{owner}</span>
                  <span className="font-semibold text-slate-800 shrink-0 ml-2">{count}</span>
                </li>
              ))}
            </ul>
          )}
          {stats.withoutTerritory > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-sm">
              <span className="text-slate-400 italic">Unassigned</span>
              <span className="font-semibold text-slate-400">{stats.withoutTerritory}</span>
            </div>
          )}
        </div>

        {/* By Industry */}
        <div className="card p-5">
          <h2 className="font-semibold text-slate-700 mb-4">Top Industries</h2>
          {topIndustries.length === 0 ? (
            <p className="text-sm text-slate-400">No enriched company data yet.</p>
          ) : (
            <ul className="space-y-2">
              {topIndustries.map(([industry, count]) => (
                <li key={industry} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 truncate">{industry}</span>
                  <span className="font-semibold text-slate-800 shrink-0 ml-2">{count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* By Source */}
        <div className="card p-5">
          <h2 className="font-semibold text-slate-700 mb-4">Lead Sources</h2>
          {topSources.length === 0 ? (
            <p className="text-sm text-slate-400">No imports yet.</p>
          ) : (
            <ul className="space-y-2">
              {topSources.map(([source, count]) => (
                <li key={source} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 truncate">{source}</span>
                  <span className="font-semibold text-slate-800 shrink-0 ml-2">{count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent Imports */}
      {stats.recentBatches.length > 0 && (
        <div className="card p-5">
          <h2 className="font-semibold text-slate-700 mb-4">Recent Imports</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left">
                <th className="pb-2 font-medium text-slate-500">Source</th>
                <th className="pb-2 font-medium text-slate-500">Type</th>
                <th className="pb-2 font-medium text-slate-500">Date</th>
                <th className="pb-2 font-medium text-slate-500">Leads</th>
                <th className="pb-2 font-medium text-slate-500">Imported</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {stats.recentBatches.map((batch) => (
                <tr key={batch.id} className="table-row-hover">
                  <td className="py-2 font-medium text-slate-800">{batch.sourceName}</td>
                  <td className="py-2">
                    <span className={batch.sourceType === "webinar" ? "badge-purple" : "badge-blue"}>
                      {batch.sourceType}
                    </span>
                  </td>
                  <td className="py-2 text-slate-600">{batch.sourceDate}</td>
                  <td className="py-2 text-slate-800">{batch.leadIds.length}</td>
                  <td className="py-2 text-slate-500">{formatDateTime(batch.importedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
