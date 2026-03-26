"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import type { Lead } from "@/lib/types";
import { fullName, formatDateTime } from "@/lib/utils";
import EnrichmentBadge from "@/components/EnrichmentBadge";
import SourceBadge from "@/components/SourceBadge";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">{title}</h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string | number | null }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-4">
      <span className="text-xs font-medium text-slate-400 w-32 shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-slate-800 break-all">{String(value)}</span>
    </div>
  );
}

function FieldLink({ label, value, href }: { label: string; value?: string | null; href?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-4">
      <span className="text-xs font-medium text-slate-400 w-32 shrink-0 pt-0.5">{label}</span>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline break-all">
          {value}
        </a>
      ) : (
        <span className="text-sm text-slate-800">{value}</span>
      )}
    </div>
  );
}

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [enriching, setEnriching] = useState(false);
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [tagInput, setTagInput] = useState("");

  useEffect(() => {
    fetch(`/api/leads/${id}`)
      .then((r) => r.json())
      .then((j) => {
        setLead(j.data);
        setNotes(j.data?.notes || "");
        setLoading(false);
      });
  }, [id]);

  async function enrich() {
    setEnriching(true);
    const res = await fetch("/api/enrich", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId: id }),
    });
    const json = await res.json();
    if (json.ok) setLead(json.data);
    setEnriching(false);
  }

  async function saveNotes() {
    setSavingNotes(true);
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes }),
    });
    const json = await res.json();
    if (json.ok) setLead(json.data);
    setSavingNotes(false);
  }

  async function addTag() {
    const tag = tagInput.trim();
    if (!tag || !lead) return;
    const tags = [...lead.tags, tag];
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tags }),
    });
    const json = await res.json();
    if (json.ok) { setLead(json.data); setTagInput(""); }
  }

  async function removeTag(tag: string) {
    if (!lead) return;
    const tags = lead.tags.filter((t) => t !== tag);
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tags }),
    });
    const json = await res.json();
    if (json.ok) setLead(json.data);
  }

  async function deleteLead() {
    if (!confirm("Delete this lead?")) return;
    await fetch(`/api/leads/${id}`, { method: "DELETE" });
    router.push("/leads");
  }

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;
  if (!lead) return <div className="p-8 text-slate-400">Lead not found.</div>;

  const c = lead.enrichedContact;
  const co = lead.enrichedCompany;

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
            <Link href="/leads" className="hover:text-slate-600">Leads</Link>
            <span>/</span>
            <span>{fullName(lead)}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-800">{fullName(lead)}</h1>
          <div className="flex items-center gap-2 mt-2">
            <SourceBadge type={lead.sourceType} />
            <span className="text-sm text-slate-500">{lead.sourceName} · {lead.sourceDate}</span>
            <EnrichmentBadge status={lead.enrichment.status} />
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          {(lead.enrichment.status === "pending" || lead.enrichment.status === "error" || lead.enrichment.status === "not_found") && (
            <button onClick={enrich} disabled={enriching} className="btn-primary">
              {enriching ? "Enriching..." : "Enrich with ZoomInfo"}
            </button>
          )}
          {lead.enrichment.status === "enriched" && (
            <button onClick={enrich} disabled={enriching} className="btn-secondary">
              {enriching ? "..." : "Re-enrich"}
            </button>
          )}
          <button onClick={deleteLead} className="btn-danger">Delete</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Raw Contact Info */}
        <Section title="Contact (Imported)">
          <Field label="First Name" value={lead.firstName} />
          <Field label="Last Name" value={lead.lastName} />
          <Field label="Email" value={lead.email} />
          <Field label="Phone" value={lead.phone} />
          <Field label="Title" value={lead.title} />
          <Field label="Company" value={lead.company} />
          <Field label="City" value={lead.city} />
          <Field label="State" value={lead.state} />
          <Field label="Country" value={lead.country} />
          {lead.linkedIn && (
            <FieldLink label="LinkedIn" value={lead.linkedIn} href={lead.linkedIn} />
          )}
        </Section>

        {/* Territory */}
        <Section title="Territory Assignment">
          {lead.territory ? (
            <>
              <Field label="Owner" value={lead.territory.owner} />
              <Field label="Owner Email" value={lead.territory.ownerEmail} />
              <Field label="Team" value={lead.territory.team} />
              <Field label="Region" value={lead.territory.region} />
              <Field label="Segment" value={lead.territory.segment} />
              <Field label="Rule Applied" value={lead.territory.ruleName} />
              <Field label="Tagged At" value={formatDateTime(lead.territory.appliedAt)} />
            </>
          ) : (
            <div className="text-sm text-slate-400">
              No territory assigned. Check your{" "}
              <Link href="/territory-rules" className="text-blue-600 hover:underline">
                territory rules
              </Link>{" "}
              — rules apply after enrichment.
            </div>
          )}
        </Section>

        {/* ZoomInfo Contact */}
        <Section title="ZoomInfo — Contact">
          {c ? (
            <>
              <Field label="ZI Contact ID" value={c.ziContactId} />
              <Field label="Job Title" value={c.jobTitle} />
              <Field label="Department" value={c.department} />
              <Field label="Function" value={c.jobFunction} />
              <Field label="Mgmt Level" value={c.managementLevel} />
              <Field label="Direct Phone" value={c.phone} />
              <Field label="Mobile Phone" value={c.mobilePhone} />
              <FieldLink label="LinkedIn" value={c.linkedInUrl} href={c.linkedInUrl} />
              <Field label="City" value={c.city} />
              <Field label="State" value={c.state} />
              <Field label="Country" value={c.country} />
              <Field label="Zip" value={c.zipCode} />
            </>
          ) : (
            <p className="text-sm text-slate-400">
              {lead.enrichment.status === "pending"
                ? "Not yet enriched."
                : lead.enrichment.status === "not_found"
                ? "Contact not found in ZoomInfo."
                : lead.enrichment.errorMessage || "No contact data."}
            </p>
          )}
        </Section>

        {/* ZoomInfo Company */}
        <Section title="ZoomInfo — Company">
          {co ? (
            <>
              <Field label="ZI Company ID" value={co.ziCompanyId} />
              <Field label="Company Name" value={co.name} />
              <FieldLink label="Website" value={co.website} href={co.website} />
              <Field label="Industry" value={co.industry} />
              <Field label="Sub-Industry" value={co.subIndustry} />
              <Field label="Employee Range" value={co.employeeRange} />
              <Field label="Employee Count" value={co.employeeCount} />
              <Field label="Revenue Range" value={co.revenueRange} />
              <Field label="HQ Address" value={co.hqAddress} />
              <Field label="HQ City" value={co.hqCity} />
              <Field label="HQ State" value={co.hqState} />
              <Field label="HQ Country" value={co.hqCountry} />
              <Field label="HQ Zip" value={co.hqZip} />
              <Field label="HQ Phone" value={co.hqPhone} />
              <FieldLink label="LinkedIn" value={co.linkedInUrl} href={co.linkedInUrl} />
              <Field label="Ticker" value={co.ticker} />
              <Field label="SIC" value={co.sicCode} />
              <Field label="NAICS" value={co.naicsCode} />
              <Field label="Founded" value={co.founded} />
              {co.technologies && co.technologies.length > 0 && (
                <div className="flex items-start gap-4">
                  <span className="text-xs font-medium text-slate-400 w-32 shrink-0 pt-0.5">Technologies</span>
                  <div className="flex flex-wrap gap-1">
                    {co.technologies.map((t) => (
                      <span key={t} className="badge-gray text-xs">{t}</span>
                    ))}
                  </div>
                </div>
              )}
              {co.description && (
                <div className="flex items-start gap-4">
                  <span className="text-xs font-medium text-slate-400 w-32 shrink-0 pt-0.5">Description</span>
                  <p className="text-sm text-slate-600 leading-relaxed">{co.description}</p>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-400">
              {lead.enrichment.status === "pending"
                ? "Not yet enriched."
                : "Company not found in ZoomInfo."}
            </p>
          )}
        </Section>
      </div>

      {/* Tags */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3">Tags</h3>
        <div className="flex flex-wrap gap-2 mb-3">
          {lead.tags.map((tag) => (
            <span key={tag} className="badge-blue flex items-center gap-1">
              {tag}
              <button onClick={() => removeTag(tag)} className="ml-1 text-blue-400 hover:text-blue-700 leading-none">×</button>
            </span>
          ))}
          {lead.tags.length === 0 && <span className="text-sm text-slate-400">No tags yet.</span>}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Add a tag..."
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTag()}
            className="input w-48"
          />
          <button onClick={addTag} className="btn-secondary">Add</button>
        </div>
      </div>

      {/* Notes */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3">Notes</h3>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          className="input resize-none"
          placeholder="Internal notes about this lead..."
        />
        <div className="mt-2 flex items-center gap-2">
          <button onClick={saveNotes} disabled={savingNotes} className="btn-primary">
            {savingNotes ? "Saving..." : "Save Notes"}
          </button>
          {lead.updatedAt && (
            <span className="text-xs text-slate-400">Last updated {formatDateTime(lead.updatedAt)}</span>
          )}
        </div>
      </div>

      {/* Meta */}
      <div className="text-xs text-slate-400 space-y-1">
        <div>Lead ID: {lead.id}</div>
        <div>Import Batch: {lead.importBatchId}</div>
        <div>Imported: {formatDateTime(lead.importedAt)}</div>
        {lead.enrichment.enrichedAt && (
          <div>Enriched: {formatDateTime(lead.enrichment.enrichedAt)}</div>
        )}
      </div>
    </div>
  );
}
