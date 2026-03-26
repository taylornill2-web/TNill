"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import type { Lead } from "@/lib/types";
import { fullName, displayCompany, displayTitle, displayLocation, formatDate } from "@/lib/utils";
import EnrichmentBadge from "@/components/EnrichmentBadge";
import SourceBadge from "@/components/SourceBadge";

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [enriching, setEnriching] = useState<string | null>(null);
  const [bulkEnriching, setBulkEnriching] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Filters
  const [q, setQ] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [enrichmentStatus, setEnrichmentStatus] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (q) params.set("q", q);
    if (sourceType) params.set("sourceType", sourceType);
    if (enrichmentStatus) params.set("enrichmentStatus", enrichmentStatus);
    const res = await fetch(`/api/leads?${params}`);
    const json = await res.json();
    setLeads(json.data || []);
    setTotal(json.total || 0);
    setLoading(false);
  }, [q, sourceType, enrichmentStatus, page]);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setPage(1), 300);
    return () => clearTimeout(t);
  }, [q]);

  async function enrichLead(id: string) {
    setEnriching(id);
    await fetch("/api/enrich", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId: id }) });
    setEnriching(null);
    fetchLeads();
  }

  async function enrichBulk() {
    setBulkEnriching(true);
    const ids = selected.size > 0 ? Array.from(selected) : undefined;
    await fetch("/api/enrich/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ids ? { ids } : {}),
    });
    setBulkEnriching(false);
    setSelected(new Set());
    fetchLeads();
  }

  async function deleteSelected() {
    if (!selected.size) return;
    if (!confirm(`Delete ${selected.size} lead(s)?`)) return;
    await fetch(`/api/leads?ids=${Array.from(selected).join(",")}`, { method: "DELETE" });
    setSelected(new Set());
    fetchLeads();
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selected.size === leads.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(leads.map((l) => l.id)));
    }
  }

  const pendingCount = leads.filter((l) => l.enrichment.status === "pending" || l.enrichment.status === "error").length;

  return (
    <div className="p-6 space-y-4 max-w-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Leads</h1>
          <p className="text-sm text-slate-500">{total.toLocaleString()} total leads</p>
        </div>
        <div className="flex gap-2">
          {selected.size > 0 && (
            <>
              <button onClick={enrichBulk} disabled={bulkEnriching} className="btn-primary">
                {bulkEnriching ? "Enriching..." : `Enrich ${selected.size} Selected`}
              </button>
              <button onClick={deleteSelected} className="btn-danger">
                Delete {selected.size}
              </button>
            </>
          )}
          {selected.size === 0 && pendingCount > 0 && (
            <button onClick={enrichBulk} disabled={bulkEnriching} className="btn-primary">
              {bulkEnriching ? "Enriching..." : `Enrich All Pending (${pendingCount})`}
            </button>
          )}
          <a
            href={selected.size > 0 ? `/api/export?ids=${Array.from(selected).join(",")}` : "/api/export"}
            className="btn-secondary"
          >
            Export CSV
          </a>
          <Link href="/import" className="btn-primary">+ Import</Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <input
          type="search"
          placeholder="Search name, email, company..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="input w-72"
        />
        <select value={sourceType} onChange={(e) => setSourceType(e.target.value)} className="input w-36">
          <option value="">All Sources</option>
          <option value="event">Event</option>
          <option value="webinar">Webinar</option>
        </select>
        <select value={enrichmentStatus} onChange={(e) => setEnrichmentStatus(e.target.value)} className="input w-40">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="enriched">Enriched</option>
          <option value="partial">Partial</option>
          <option value="not_found">Not Found</option>
          <option value="error">Error</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={leads.length > 0 && selected.size === leads.length}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300"
                  />
                </th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Name</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Email</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Company</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Title</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Location</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Source</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Enrichment</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Owner</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Imported</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-slate-400">
                    Loading...
                  </td>
                </tr>
              )}
              {!loading && leads.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-slate-400">
                    No leads found.{" "}
                    <Link href="/import" className="text-blue-600 hover:underline">
                      Import leads
                    </Link>
                  </td>
                </tr>
              )}
              {leads.map((lead) => (
                <tr key={lead.id} className={`table-row-hover ${selected.has(lead.id) ? "bg-blue-50" : ""}`}>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(lead.id)}
                      onChange={() => toggleSelect(lead.id)}
                      className="rounded border-slate-300"
                    />
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">
                    <Link href={`/leads/${lead.id}`} className="hover:text-blue-600">
                      {fullName(lead)}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600 max-w-[200px] truncate">{lead.email}</td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{displayCompany(lead)}</td>
                  <td className="px-4 py-3 text-slate-600 max-w-[180px] truncate">{displayTitle(lead)}</td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{displayLocation(lead)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <SourceBadge type={lead.sourceType} />
                    <div className="text-xs text-slate-400 mt-0.5 truncate max-w-[110px]">{lead.sourceName}</div>
                  </td>
                  <td className="px-4 py-3">
                    <EnrichmentBadge status={lead.enrichment.status} />
                  </td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    {lead.territory ? (
                      <div>
                        <div className="font-medium text-slate-700 text-xs">{lead.territory.owner}</div>
                        {lead.territory.team && <div className="text-slate-400 text-xs">{lead.territory.team}</div>}
                      </div>
                    ) : (
                      <span className="text-slate-300 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-400 whitespace-nowrap text-xs">{formatDate(lead.importedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center gap-1 justify-end">
                      {(lead.enrichment.status === "pending" || lead.enrichment.status === "error") && (
                        <button
                          onClick={() => enrichLead(lead.id)}
                          disabled={enriching === lead.id}
                          className="btn-ghost text-xs py-1 px-2"
                        >
                          {enriching === lead.id ? "..." : "Enrich"}
                        </button>
                      )}
                      <Link href={`/leads/${lead.id}`} className="btn-ghost text-xs py-1 px-2">
                        View
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > pageSize && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-sm text-slate-600">
            <span>
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="btn-secondary py-1 px-2 text-xs"
              >
                Previous
              </button>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={page * pageSize >= total}
                className="btn-secondary py-1 px-2 text-xs"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
