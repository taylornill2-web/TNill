"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import type { LeadImportRecord, LeadSourceType } from "@/lib/types";

// Standard column headers we can auto-detect
const FIELD_MAP: Record<string, keyof LeadImportRecord> = {
  "first name": "firstName",
  firstname: "firstName",
  "first_name": "firstName",
  fname: "firstName",
  "last name": "lastName",
  lastname: "lastName",
  "last_name": "lastName",
  lname: "lastName",
  email: "email",
  "email address": "email",
  emailaddress: "email",
  phone: "phone",
  "phone number": "phone",
  telephone: "phone",
  mobile: "phone",
  title: "title",
  "job title": "title",
  jobtitle: "title",
  position: "title",
  role: "title",
  company: "company",
  "company name": "company",
  companyname: "company",
  organization: "company",
  website: "website",
  "company website": "website",
  url: "website",
  city: "city",
  state: "state",
  region: "state",
  country: "country",
  linkedin: "linkedIn",
  "linkedin url": "linkedIn",
  "linkedin profile": "linkedIn",
  notes: "notes",
  note: "notes",
};

type Step = "upload" | "map" | "confirm" | "done";

interface MappedField {
  csvHeader: string;
  mapped: keyof LeadImportRecord | "";
}

export default function ImportPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("upload");
  const [sourceType, setSourceType] = useState<LeadSourceType>("event");
  const [sourceName, setSourceName] = useState("");
  const [sourceDate, setSourceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fileName, setFileName] = useState("");
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [fieldMappings, setFieldMappings] = useState<MappedField[]>([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ batchId: string; imported: number; skipped: number } | null>(null);
  const [error, setError] = useState("");

  function handleFile(file: File) {
    setFileName(file.name);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const headers = results.meta.fields || [];
        const rows = results.data as Record<string, string>[];
        setCsvHeaders(headers);
        setCsvRows(rows);

        // Auto-map columns
        const mappings: MappedField[] = headers.map((h) => ({
          csvHeader: h,
          mapped: FIELD_MAP[h.toLowerCase().trim()] || "",
        }));
        setFieldMappings(mappings);
        setStep("map");
      },
      error: (err) => setError(err.message),
    });
  }

  async function doImport() {
    if (!sourceName.trim()) { setError("Event/Webinar name is required."); return; }
    if (!sourceDate) { setError("Date is required."); return; }

    setImporting(true);
    setError("");

    // Build records from CSV using mappings
    const rows: LeadImportRecord[] = csvRows.map((row) => {
      const record: Partial<LeadImportRecord> = {};
      for (const mapping of fieldMappings) {
        if (mapping.mapped && row[mapping.csvHeader] !== undefined) {
          (record as Record<string, string>)[mapping.mapped] = row[mapping.csvHeader]?.trim() || "";
        }
      }
      return record as LeadImportRecord;
    }).filter((r) => r.email);

    if (rows.length === 0) {
      setError("No rows with an email address found. Make sure to map the Email column.");
      setImporting(false);
      return;
    }

    const res = await fetch("/api/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourceType, sourceName, sourceDate, fileName, rows }),
    });
    const json = await res.json();
    setImporting(false);

    if (!json.ok) { setError(json.error || "Import failed."); return; }
    setResult({ batchId: json.batchId, imported: json.imported, skipped: json.skippedDuplicates });
    setStep("done");
  }

  const LEAD_FIELDS: { value: keyof LeadImportRecord; label: string }[] = [
    { value: "firstName", label: "First Name" },
    { value: "lastName", label: "Last Name" },
    { value: "email", label: "Email *" },
    { value: "phone", label: "Phone" },
    { value: "title", label: "Job Title" },
    { value: "company", label: "Company" },
    { value: "website", label: "Website" },
    { value: "city", label: "City" },
    { value: "state", label: "State" },
    { value: "country", label: "Country" },
    { value: "linkedIn", label: "LinkedIn URL" },
    { value: "notes", label: "Notes" },
  ];

  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Import Leads</h1>
        <p className="text-sm text-slate-500 mt-0.5">Import event or webinar attendees from a CSV file</p>
      </div>

      {/* Steps indicator */}
      <div className="flex items-center gap-2 mb-8 text-sm">
        {(["upload", "map", "confirm", "done"] as Step[]).map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            {i > 0 && <div className="w-8 h-px bg-slate-200" />}
            <div className={`flex items-center gap-1.5 ${step === s ? "text-blue-600 font-medium" : "text-slate-400"}`}>
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${step === s ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-500"}`}>
                {i + 1}
              </div>
              <span className="capitalize">{s === "map" ? "Map Fields" : s === "done" ? "Done" : s.charAt(0).toUpperCase() + s.slice(1)}</span>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>
      )}

      {/* Step 1: Upload */}
      {step === "upload" && (
        <div className="card p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Source Type</label>
              <select value={sourceType} onChange={(e) => setSourceType(e.target.value as LeadSourceType)} className="input">
                <option value="event">Event</option>
                <option value="webinar">Webinar</option>
              </select>
            </div>
            <div>
              <label className="label">Event / Webinar Name</label>
              <input
                type="text"
                placeholder="e.g. Dreamforce 2025"
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="label">Event Date</label>
              <input type="date" value={sourceDate} onChange={(e) => setSourceDate(e.target.value)} className="input" />
            </div>
          </div>

          <div>
            <label className="label">CSV File</label>
            <div
              className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors cursor-pointer"
              onClick={() => fileRef.current?.click()}
              onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
              onDragOver={(e) => e.preventDefault()}
            >
              <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
              <svg className="w-10 h-10 text-slate-300 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-slate-500">Drop a CSV file here or <span className="text-blue-600">click to browse</span></p>
              <p className="text-xs text-slate-400 mt-1">Must include an Email column</p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-400 font-medium mb-2">Expected CSV columns (auto-detected)</p>
            <div className="flex flex-wrap gap-1">
              {LEAD_FIELDS.map((f) => (
                <span key={f.value} className="badge-gray text-xs">{f.label}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Map Fields */}
      {step === "map" && (
        <div className="card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-slate-700">{fileName}</p>
              <p className="text-sm text-slate-500">{csvRows.length} rows detected</p>
            </div>
            <button onClick={() => setStep("upload")} className="btn-ghost text-sm">← Back</button>
          </div>

          <div>
            <p className="text-sm font-medium text-slate-600 mb-3">
              Map each CSV column to a Lead Tagger field. Only Email is required.
            </p>
            <div className="space-y-2">
              {fieldMappings.map((mapping, i) => (
                <div key={mapping.csvHeader} className="flex items-center gap-3">
                  <div className="w-48 text-sm font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded px-2 py-1.5 truncate">
                    {mapping.csvHeader}
                  </div>
                  <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <select
                    value={mapping.mapped}
                    onChange={(e) => {
                      const updated = [...fieldMappings];
                      updated[i] = { ...mapping, mapped: e.target.value as keyof LeadImportRecord | "" };
                      setFieldMappings(updated);
                    }}
                    className="input flex-1"
                  >
                    <option value="">(skip)</option>
                    {LEAD_FIELDS.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                  {/* Preview first value */}
                  {csvRows[0]?.[mapping.csvHeader] && (
                    <div className="text-xs text-slate-400 w-32 truncate italic">
                      e.g. {csvRows[0][mapping.csvHeader]}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <button onClick={() => setStep("confirm")} className="btn-primary">
              Preview Import →
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Confirm */}
      {step === "confirm" && (
        <div className="card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-700">Import Preview</h2>
            <button onClick={() => setStep("map")} className="btn-ghost text-sm">← Back</button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-slate-50 rounded-lg p-3">
              <div className="text-slate-400 text-xs">Source</div>
              <div className="font-medium text-slate-800">{sourceName}</div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <div className="text-slate-400 text-xs">Type</div>
              <div className="font-medium text-slate-800 capitalize">{sourceType}</div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <div className="text-slate-400 text-xs">Date</div>
              <div className="font-medium text-slate-800">{sourceDate}</div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <div className="text-slate-400 text-xs">Rows to Import</div>
              <div className="font-medium text-slate-800">{csvRows.filter(r => {
                const emailMapping = fieldMappings.find(m => m.mapped === "email");
                return emailMapping && r[emailMapping.csvHeader];
              }).length}</div>
            </div>
          </div>

          {/* Preview table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs border border-slate-200 rounded">
              <thead className="bg-slate-50">
                <tr>
                  {fieldMappings.filter(m => m.mapped).map(m => (
                    <th key={m.csvHeader} className="px-2 py-2 text-left font-medium text-slate-500 border-b border-slate-200">
                      {m.mapped}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {csvRows.slice(0, 5).map((row, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    {fieldMappings.filter(m => m.mapped).map(m => (
                      <td key={m.csvHeader} className="px-2 py-1.5 text-slate-700 max-w-[120px] truncate">
                        {row[m.csvHeader] || "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {csvRows.length > 5 && <p className="text-xs text-slate-400 mt-1">...and {csvRows.length - 5} more rows</p>}
          </div>

          <div className="flex gap-2">
            <button onClick={doImport} disabled={importing} className="btn-primary">
              {importing ? "Importing..." : `Import ${csvRows.length} Leads`}
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Done */}
      {step === "done" && result && (
        <div className="card p-8 text-center space-y-4">
          <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-6 h-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-slate-800">Import Complete!</h2>
          <div className="text-sm text-slate-600 space-y-1">
            <p><span className="font-semibold text-emerald-600">{result.imported}</span> leads imported successfully</p>
            {result.skipped > 0 && <p><span className="font-semibold text-yellow-600">{result.skipped}</span> duplicates skipped</p>}
          </div>
          <div className="flex gap-3 justify-center">
            <button
              onClick={async () => {
                await fetch("/api/enrich/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
                router.push("/leads");
              }}
              className="btn-primary"
            >
              Enrich All Leads with ZoomInfo
            </button>
            <button onClick={() => router.push("/leads")} className="btn-secondary">
              View Leads
            </button>
            <button
              onClick={() => {
                setStep("upload");
                setSourceName("");
                setCsvRows([]);
                setCsvHeaders([]);
                setResult(null);
                setError("");
              }}
              className="btn-ghost"
            >
              Import Another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
