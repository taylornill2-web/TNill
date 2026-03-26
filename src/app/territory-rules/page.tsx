"use client";

import { useEffect, useState } from "react";
import type { TerritoryRule, TerritoryCondition, ConditionField, ConditionOperator } from "@/lib/types";
import { FIELD_LABELS, OPERATOR_LABELS } from "@/lib/territory";
import { v4 as uuidv4 } from "uuid";

// Which operators make sense for each field type
const NUMERIC_FIELDS: ConditionField[] = ["employeeCount"];
const LIST_FIELDS: ConditionField[] = [
  "hqState", "hqCountry", "contactState", "contactCountry",
  "industry", "subIndustry", "employeeRange", "revenueRange",
  "managementLevel", "department",
];

function getOperators(field: ConditionField): ConditionOperator[] {
  if (NUMERIC_FIELDS.includes(field)) return ["greater_than", "less_than", "equals", "not_equals"];
  if (LIST_FIELDS.includes(field)) return ["equals", "not_equals", "in", "not_in"];
  return ["equals", "not_equals", "contains", "not_contains", "starts_with", "in", "not_in"];
}

const EMPTY_RULE: Partial<TerritoryRule> = {
  name: "",
  description: "",
  priority: 10,
  enabled: true,
  matchMode: "all",
  conditions: [],
  owner: "",
  ownerEmail: "",
  team: "",
  region: "",
  segment: "",
};

function ConditionRow({
  condition,
  onChange,
  onRemove,
}: {
  condition: TerritoryCondition;
  onChange: (c: TerritoryCondition) => void;
  onRemove: () => void;
}) {
  const operators = getOperators(condition.field);

  return (
    <div className="flex items-start gap-2 bg-slate-50 rounded-lg p-3">
      {/* Field */}
      <select
        value={condition.field}
        onChange={(e) => onChange({ ...condition, field: e.target.value as ConditionField, value: "" })}
        className="input flex-1 min-w-0"
      >
        {(Object.keys(FIELD_LABELS) as ConditionField[]).map((f) => (
          <option key={f} value={f}>{FIELD_LABELS[f]}</option>
        ))}
      </select>

      {/* Operator */}
      <select
        value={condition.operator}
        onChange={(e) => onChange({ ...condition, operator: e.target.value as ConditionOperator })}
        className="input w-40 shrink-0"
      >
        {operators.map((op) => (
          <option key={op} value={op}>{OPERATOR_LABELS[op]}</option>
        ))}
      </select>

      {/* Value */}
      <input
        type={NUMERIC_FIELDS.includes(condition.field) ? "number" : "text"}
        placeholder={condition.operator === "in" || condition.operator === "not_in" ? "comma-separated values" : "value"}
        value={Array.isArray(condition.value) ? condition.value.join(", ") : String(condition.value || "")}
        onChange={(e) => {
          const raw = e.target.value;
          const val =
            condition.operator === "in" || condition.operator === "not_in"
              ? raw.split(",").map((v) => v.trim()).filter(Boolean)
              : NUMERIC_FIELDS.includes(condition.field)
              ? Number(raw)
              : raw;
          onChange({ ...condition, value: val });
        }}
        className="input flex-1 min-w-0"
      />

      <button
        type="button"
        onClick={onRemove}
        className="btn-ghost text-red-400 hover:text-red-600 p-2 shrink-0"
        aria-label="Remove condition"
      >
        ×
      </button>
    </div>
  );
}

function RuleForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: Partial<TerritoryRule>;
  onSave: (rule: Partial<TerritoryRule>) => Promise<void>;
  onCancel: () => void;
}) {
  const [rule, setRule] = useState<Partial<TerritoryRule>>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function set(key: keyof TerritoryRule, value: unknown) {
    setRule((r) => ({ ...r, [key]: value }));
  }

  function addCondition() {
    const cond: TerritoryCondition = {
      id: uuidv4(),
      field: "hqState",
      operator: "in",
      value: [],
    };
    set("conditions", [...(rule.conditions || []), cond]);
  }

  function updateCondition(id: string, updated: TerritoryCondition) {
    set("conditions", (rule.conditions || []).map((c) => (c.id === id ? updated : c)));
  }

  function removeCondition(id: string) {
    set("conditions", (rule.conditions || []).filter((c) => c.id !== id));
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      await onSave(rule);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    }
    setSaving(false);
  }

  return (
    <div className="space-y-5">
      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>}

      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="label">Rule Name *</label>
          <input type="text" value={rule.name || ""} onChange={(e) => set("name", e.target.value)} className="input" placeholder="e.g. West Coast Enterprise" />
        </div>
        <div className="col-span-2">
          <label className="label">Description</label>
          <input type="text" value={rule.description || ""} onChange={(e) => set("description", e.target.value)} className="input" placeholder="Optional description" />
        </div>
        <div>
          <label className="label">Priority (lower = first)</label>
          <input type="number" value={rule.priority ?? 10} onChange={(e) => set("priority", parseInt(e.target.value, 10))} className="input" min={0} />
        </div>
        <div className="flex items-center gap-3 pt-6">
          <input type="checkbox" id="enabled" checked={rule.enabled !== false} onChange={(e) => set("enabled", e.target.checked)} className="rounded border-slate-300" />
          <label htmlFor="enabled" className="text-sm font-medium text-slate-700">Enabled</label>
        </div>
      </div>

      {/* Assignment */}
      <div>
        <h3 className="text-sm font-semibold text-slate-600 mb-3">Assignment</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Owner Name *</label>
            <input type="text" value={rule.owner || ""} onChange={(e) => set("owner", e.target.value)} className="input" placeholder="e.g. John Smith" />
          </div>
          <div>
            <label className="label">Owner Email</label>
            <input type="email" value={rule.ownerEmail || ""} onChange={(e) => set("ownerEmail", e.target.value)} className="input" placeholder="john@company.com" />
          </div>
          <div>
            <label className="label">Team</label>
            <input type="text" value={rule.team || ""} onChange={(e) => set("team", e.target.value)} className="input" placeholder="e.g. West Sales" />
          </div>
          <div>
            <label className="label">Region</label>
            <input type="text" value={rule.region || ""} onChange={(e) => set("region", e.target.value)} className="input" placeholder="e.g. West Coast" />
          </div>
          <div>
            <label className="label">Segment</label>
            <input type="text" value={rule.segment || ""} onChange={(e) => set("segment", e.target.value)} className="input" placeholder="e.g. Enterprise, Mid-Market, SMB" />
          </div>
        </div>
      </div>

      {/* Conditions */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-600">Conditions</h3>
            <p className="text-xs text-slate-400 mt-0.5">Lead must match these conditions to be assigned this territory</p>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-500">Match</label>
            <select
              value={rule.matchMode || "all"}
              onChange={(e) => set("matchMode", e.target.value)}
              className="input text-xs py-1 w-24"
            >
              <option value="all">ALL (AND)</option>
              <option value="any">ANY (OR)</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          {(rule.conditions || []).map((c) => (
            <ConditionRow
              key={c.id}
              condition={c}
              onChange={(updated) => updateCondition(c.id, updated)}
              onRemove={() => removeCondition(c.id)}
            />
          ))}
          {(!rule.conditions || rule.conditions.length === 0) && (
            <div className="text-sm text-slate-400 bg-slate-50 rounded-lg p-3 text-center">
              No conditions added. Add at least one condition.
            </div>
          )}
        </div>
        <button type="button" onClick={addCondition} className="btn-secondary mt-2 text-sm">
          + Add Condition
        </button>
      </div>

      <div className="flex gap-2 pt-2 border-t border-slate-100">
        <button onClick={handleSave} disabled={saving} className="btn-primary">
          {saving ? "Saving..." : "Save Rule"}
        </button>
        <button onClick={onCancel} className="btn-ghost">Cancel</button>
      </div>
    </div>
  );
}

export default function TerritoryRulesPage() {
  const [rules, setRules] = useState<TerritoryRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [retagging, setRetagging] = useState(false);

  async function fetchRules() {
    const res = await fetch("/api/territory-rules");
    const json = await res.json();
    setRules(json.data || []);
    setLoading(false);
  }

  useEffect(() => { fetchRules(); }, []);

  async function createRule(partial: Partial<TerritoryRule>) {
    const res = await fetch("/api/territory-rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(partial),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    setCreating(false);
    fetchRules();
  }

  async function updateRule(id: string, partial: Partial<TerritoryRule>) {
    const res = await fetch(`/api/territory-rules/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(partial),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    setEditingId(null);
    fetchRules();
  }

  async function deleteRule(id: string) {
    if (!confirm("Delete this rule?")) return;
    await fetch(`/api/territory-rules/${id}`, { method: "DELETE" });
    fetchRules();
  }

  async function toggleRule(rule: TerritoryRule) {
    await fetch(`/api/territory-rules/${rule.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !rule.enabled }),
    });
    fetchRules();
  }

  async function retagAll() {
    setRetagging(true);
    await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "retag" }),
    });
    setRetagging(false);
    alert("Territory tags re-applied to all leads.");
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Territory Rules</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Define rules to automatically assign leads to owners, teams, and regions.
            Rules are evaluated in priority order — first match wins.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={retagAll} disabled={retagging} className="btn-secondary">
            {retagging ? "Re-tagging..." : "Re-tag All Leads"}
          </button>
          {!creating && (
            <button onClick={() => setCreating(true)} className="btn-primary">+ New Rule</button>
          )}
        </div>
      </div>

      {/* New rule form */}
      {creating && (
        <div className="card p-6">
          <h2 className="font-semibold text-slate-700 mb-4">New Territory Rule</h2>
          <RuleForm
            initial={{ ...EMPTY_RULE, priority: (rules.length + 1) * 10 }}
            onSave={createRule}
            onCancel={() => setCreating(false)}
          />
        </div>
      )}

      {/* Rules list */}
      {loading ? (
        <div className="text-slate-400 text-sm">Loading...</div>
      ) : rules.length === 0 && !creating ? (
        <div className="card p-8 text-center text-slate-400">
          <p className="mb-2">No territory rules yet.</p>
          <p className="text-sm">Rules determine which rep/team owns a lead based on company data like state, industry, or company size.</p>
          <button onClick={() => setCreating(true)} className="btn-primary mt-4">Create First Rule</button>
        </div>
      ) : (
        <div className="space-y-3">
          {rules.map((rule, idx) => (
            <div key={rule.id} className={`card p-5 ${!rule.enabled ? "opacity-60" : ""}`}>
              {editingId === rule.id ? (
                <>
                  <h3 className="font-semibold text-slate-700 mb-4">Edit: {rule.name}</h3>
                  <RuleForm
                    initial={rule}
                    onSave={(partial) => updateRule(rule.id, partial)}
                    onCancel={() => setEditingId(null)}
                  />
                </>
              ) : (
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 w-7 h-7 bg-slate-100 rounded-md text-xs font-bold text-slate-500 flex items-center justify-center shrink-0">
                        {idx + 1}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-slate-800">{rule.name}</h3>
                          {!rule.enabled && <span className="badge-gray text-xs">Disabled</span>}
                        </div>
                        {rule.description && <p className="text-sm text-slate-500 mt-0.5">{rule.description}</p>}
                        <div className="flex flex-wrap gap-2 mt-2 text-xs">
                          <span className="badge-blue">Owner: {rule.owner}</span>
                          {rule.team && <span className="badge-gray">Team: {rule.team}</span>}
                          {rule.region && <span className="badge-gray">Region: {rule.region}</span>}
                          {rule.segment && <span className="badge-purple">Segment: {rule.segment}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => toggleRule(rule)} className="btn-ghost text-xs py-1 px-2">
                        {rule.enabled ? "Disable" : "Enable"}
                      </button>
                      <button onClick={() => setEditingId(rule.id)} className="btn-secondary text-xs py-1 px-2">Edit</button>
                      <button onClick={() => deleteRule(rule.id)} className="btn-ghost text-red-500 text-xs py-1 px-2">Delete</button>
                    </div>
                  </div>

                  {/* Conditions summary */}
                  {rule.conditions.length > 0 && (
                    <div className="mt-3 pl-10">
                      <p className="text-xs text-slate-400 mb-1.5">
                        Match <strong>{rule.matchMode === "all" ? "ALL" : "ANY"}</strong> of:
                      </p>
                      <div className="space-y-1">
                        {rule.conditions.map((c) => (
                          <div key={c.id} className="text-xs text-slate-600 flex items-center gap-1">
                            <span className="font-medium">{FIELD_LABELS[c.field]}</span>
                            <span className="text-slate-400">{OPERATOR_LABELS[c.operator]}</span>
                            <span className="font-medium text-slate-700">
                              {Array.isArray(c.value) ? c.value.join(", ") : String(c.value)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* How it works info */}
      <div className="card p-5 bg-blue-50 border-blue-100">
        <h3 className="text-sm font-semibold text-blue-800 mb-2">How Territory Rules Work</h3>
        <ul className="text-sm text-blue-700 space-y-1 list-disc list-inside">
          <li>Rules are evaluated in priority order (lowest number first)</li>
          <li>The first matching rule wins — the lead is assigned that territory</li>
          <li>Rules use enriched ZoomInfo data (HQ state, industry, company size, etc.)</li>
          <li>Territory is re-applied automatically after each ZoomInfo enrichment</li>
          <li>Use &quot;Re-tag All Leads&quot; to re-evaluate all leads after changing rules</li>
        </ul>
      </div>
    </div>
  );
}
