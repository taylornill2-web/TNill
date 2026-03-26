/**
 * Territory Rule Engine
 *
 * Evaluates a lead against a prioritized list of territory rules.
 * Rules are evaluated in priority order (lowest number = first).
 * The first matching rule wins and provides the TerritoryTag.
 *
 * Each rule has a matchMode:
 *  - "all": ALL conditions must be true (AND)
 *  - "any": ANY condition must be true (OR)
 */

import type {
  Lead,
  TerritoryRule,
  TerritoryCondition,
  TerritoryTag,
  ConditionField,
} from "./types";
import { emailDomain } from "./utils";

// ─── Field Extraction ─────────────────────────────────────────────────────────

function getFieldValue(lead: Lead, field: ConditionField): string | number | null {
  const c = lead.enrichedContact;
  const co = lead.enrichedCompany;

  switch (field) {
    // Contact geography
    case "contactState":
      return c?.state || lead.state || null;
    case "contactCountry":
      return c?.country || lead.country || null;
    // Company HQ geography
    case "hqState":
      return co?.hqState || null;
    case "hqCountry":
      return co?.hqCountry || null;
    // Company firmographics
    case "industry":
      return co?.industry || null;
    case "subIndustry":
      return co?.subIndustry || null;
    case "employeeRange":
      return co?.employeeRange || null;
    case "revenueRange":
      return co?.revenueRange || null;
    case "employeeCount":
      return co?.employeeCount ?? null;
    // Identity
    case "companyName":
      return co?.name || lead.company || null;
    case "emailDomain":
      return emailDomain(lead.email);
    // Contact attributes
    case "managementLevel":
      return c?.managementLevel || null;
    case "department":
      return c?.department || null;
    case "jobTitle":
      return c?.jobTitle || lead.title || null;
    // Tech stack
    case "technology":
      // Returns pipe-delimited string for "contains" checks
      return (co?.technologies || []).join("|");
    default:
      return null;
  }
}

// ─── Condition Evaluation ─────────────────────────────────────────────────────

function evaluateCondition(lead: Lead, condition: TerritoryCondition): boolean {
  const raw = getFieldValue(lead, condition.field);
  if (raw === null || raw === undefined) return false;

  const str = String(raw).toLowerCase().trim();
  const val = condition.value;

  switch (condition.operator) {
    case "equals":
      return str === String(val).toLowerCase().trim();

    case "not_equals":
      return str !== String(val).toLowerCase().trim();

    case "contains":
      return str.includes(String(val).toLowerCase().trim());

    case "not_contains":
      return !str.includes(String(val).toLowerCase().trim());

    case "starts_with":
      return str.startsWith(String(val).toLowerCase().trim());

    case "in": {
      const list = Array.isArray(val)
        ? val.map((v) => String(v).toLowerCase().trim())
        : String(val)
            .split(",")
            .map((v) => v.toLowerCase().trim());
      // For technology field, check if any item in the list appears in the pipe-delimited string
      if (condition.field === "technology") {
        return list.some((item) => str.includes(item));
      }
      return list.includes(str);
    }

    case "not_in": {
      const list = Array.isArray(val)
        ? val.map((v) => String(v).toLowerCase().trim())
        : String(val)
            .split(",")
            .map((v) => v.toLowerCase().trim());
      if (condition.field === "technology") {
        return !list.some((item) => str.includes(item));
      }
      return !list.includes(str);
    }

    case "greater_than": {
      const num = Number(raw);
      return !isNaN(num) && num > Number(val);
    }

    case "less_than": {
      const num = Number(raw);
      return !isNaN(num) && num < Number(val);
    }

    default:
      return false;
  }
}

// ─── Rule Evaluation ──────────────────────────────────────────────────────────

function evaluateRule(lead: Lead, rule: TerritoryRule): boolean {
  if (!rule.enabled) return false;
  if (rule.conditions.length === 0) return false;

  if (rule.matchMode === "all") {
    return rule.conditions.every((c) => evaluateCondition(lead, c));
  } else {
    return rule.conditions.some((c) => evaluateCondition(lead, c));
  }
}

// ─── Public: Apply Territory Rules ───────────────────────────────────────────

/**
 * Evaluates rules in priority order (lowest priority number = first).
 * Returns a TerritoryTag from the first matching rule, or null if none match.
 */
export function applyTerritoryRules(
  lead: Lead,
  rules: TerritoryRule[]
): TerritoryTag | null {
  const sorted = [...rules].sort((a, b) => a.priority - b.priority);

  for (const rule of sorted) {
    if (evaluateRule(lead, rule)) {
      return {
        ruleId: rule.id,
        ruleName: rule.name,
        owner: rule.owner,
        ownerEmail: rule.ownerEmail,
        team: rule.team,
        region: rule.region,
        segment: rule.segment,
        appliedAt: new Date().toISOString(),
      };
    }
  }

  return null;
}

/**
 * Apply territory rules to an array of leads in-place.
 * Returns the leads with territory tags populated.
 */
export function tagLeads(leads: Lead[], rules: TerritoryRule[]): Lead[] {
  return leads.map((lead) => ({
    ...lead,
    territory: applyTerritoryRules(lead, rules) || lead.territory,
    updatedAt: new Date().toISOString(),
  }));
}

/**
 * Validate a territory rule — returns array of error strings (empty = valid).
 */
export function validateRule(rule: Partial<TerritoryRule>): string[] {
  const errors: string[] = [];
  if (!rule.name?.trim()) errors.push("Rule name is required.");
  if (!rule.owner?.trim()) errors.push("Owner is required.");
  if (!rule.conditions?.length) errors.push("At least one condition is required.");
  if (rule.priority !== undefined && (isNaN(rule.priority) || rule.priority < 0)) {
    errors.push("Priority must be a non-negative number.");
  }
  return errors;
}

// ─── Human-readable field labels ─────────────────────────────────────────────

export const FIELD_LABELS: Record<ConditionField, string> = {
  hqState: "HQ State",
  hqCountry: "HQ Country",
  contactState: "Contact State",
  contactCountry: "Contact Country",
  industry: "Industry",
  subIndustry: "Sub-Industry",
  employeeRange: "Employee Range",
  revenueRange: "Revenue Range",
  employeeCount: "Employee Count (exact)",
  companyName: "Company Name",
  emailDomain: "Email Domain",
  managementLevel: "Management Level",
  department: "Department",
  jobTitle: "Job Title",
  technology: "Technology Used",
};

export const OPERATOR_LABELS: Record<string, string> = {
  equals: "equals",
  not_equals: "does not equal",
  contains: "contains",
  not_contains: "does not contain",
  in: "is one of",
  not_in: "is not one of",
  starts_with: "starts with",
  greater_than: "greater than",
  less_than: "less than",
};
