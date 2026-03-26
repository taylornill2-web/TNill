// ─── Source / Import ─────────────────────────────────────────────────────────

export type LeadSourceType = "event" | "webinar";

export interface LeadImportRecord {
  // Required
  firstName: string;
  lastName: string;
  email: string;
  // Optional raw fields
  phone?: string;
  title?: string;
  company?: string;
  website?: string;
  city?: string;
  state?: string;
  country?: string;
  linkedIn?: string;
  notes?: string;
}

// ─── ZoomInfo Enrichment ──────────────────────────────────────────────────────

export interface ZoomInfoContact {
  ziContactId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  hasCanadaProfile?: boolean;
  phone?: string;
  mobilePhone?: string;
  jobTitle?: string;
  jobFunction?: string;
  /** C-Level | VP | Director | Manager | Non-Manager | Individual Contributor */
  managementLevel?: string;
  department?: string;
  linkedInUrl?: string;
  city?: string;
  state?: string;
  country?: string;
  zipCode?: string;
}

export interface ZoomInfoCompany {
  ziCompanyId?: string;
  name?: string;
  website?: string;
  ticker?: string;
  industry?: string;
  subIndustry?: string;
  /** Exact headcount from ZoomInfo */
  employeeCount?: number;
  /** Bucketed range, e.g. "201-500" */
  employeeRange?: string;
  /** Revenue in USD */
  revenue?: number;
  /** Bucketed range, e.g. "$10M-$50M" */
  revenueRange?: string;
  hqAddress?: string;
  hqCity?: string;
  hqState?: string;
  hqCountry?: string;
  hqZip?: string;
  hqPhone?: string;
  linkedInUrl?: string;
  sicCode?: string;
  naicsCode?: string;
  technologies?: string[];
  founded?: number;
  description?: string;
}

export type EnrichmentStatus = "pending" | "enriched" | "partial" | "not_found" | "error";

export interface EnrichmentMeta {
  status: EnrichmentStatus;
  enrichedAt?: string;
  errorMessage?: string;
  contactFound: boolean;
  companyFound: boolean;
}

// ─── Territory ───────────────────────────────────────────────────────────────

export type ConditionField =
  | "hqState"
  | "hqCountry"
  | "contactState"
  | "contactCountry"
  | "industry"
  | "subIndustry"
  | "employeeRange"
  | "revenueRange"
  | "employeeCount"
  | "companyName"
  | "emailDomain"
  | "managementLevel"
  | "department"
  | "jobTitle"
  | "technology";

export type ConditionOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "not_contains"
  | "in"
  | "not_in"
  | "starts_with"
  | "greater_than"
  | "less_than";

export interface TerritoryCondition {
  id: string;
  field: ConditionField;
  operator: ConditionOperator;
  /** String | string[] | number depending on operator */
  value: string | string[] | number;
}

export interface TerritoryRule {
  id: string;
  name: string;
  description?: string;
  /** Lower number = evaluated first */
  priority: number;
  enabled: boolean;
  /** "all" = AND logic across conditions; "any" = OR logic */
  matchMode: "all" | "any";
  conditions: TerritoryCondition[];
  // Assignment fields
  owner: string;
  ownerEmail?: string;
  team?: string;
  region?: string;
  segment?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TerritoryTag {
  ruleId: string;
  ruleName: string;
  owner: string;
  ownerEmail?: string;
  team?: string;
  region?: string;
  segment?: string;
  appliedAt: string;
}

// ─── Lead ─────────────────────────────────────────────────────────────────────

export interface Lead {
  id: string;
  // Source
  sourceType: LeadSourceType;
  sourceName: string;
  sourceDate: string;
  importedAt: string;
  importBatchId: string;
  // Raw contact data
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  title?: string;
  company?: string;
  website?: string;
  city?: string;
  state?: string;
  country?: string;
  linkedIn?: string;
  // ZoomInfo enriched
  enrichedContact?: ZoomInfoContact;
  enrichedCompany?: ZoomInfoCompany;
  enrichment: EnrichmentMeta;
  // Territory
  territory?: TerritoryTag;
  // Free-form tags
  tags: string[];
  notes?: string;
  updatedAt: string;
}

// ─── Import Batch ─────────────────────────────────────────────────────────────

export interface ImportBatch {
  id: string;
  sourceType: LeadSourceType;
  sourceName: string;
  sourceDate: string;
  fileName: string;
  totalRows: number;
  importedAt: string;
  leadIds: string[];
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export interface AppSettings {
  zoomInfoClientId: string;
  zoomInfoUsername: string;
  zoomInfoPrivateKey: string;
  mockMode: boolean;
  defaultOwner: string;
  defaultRegion: string;
}

// ─── API Response helpers ─────────────────────────────────────────────────────

export interface ApiOk<T> {
  ok: true;
  data: T;
}
export interface ApiErr {
  ok: false;
  error: string;
}
export type ApiResponse<T> = ApiOk<T> | ApiErr;

// ─── Dashboard stats ──────────────────────────────────────────────────────────

export interface DashboardStats {
  totalLeads: number;
  enrichedLeads: number;
  pendingEnrichment: number;
  notFound: number;
  withTerritory: number;
  withoutTerritory: number;
  bySource: Record<string, number>;
  byOwner: Record<string, number>;
  byIndustry: Record<string, number>;
  recentBatches: ImportBatch[];
}
