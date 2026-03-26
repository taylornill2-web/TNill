/**
 * ZoomInfo API v2.1 client.
 *
 * Supports two modes:
 *  - mockMode: returns realistic synthetic data (no API calls needed)
 *  - live mode: authenticates via RSA-signed JWT and calls the ZoomInfo API
 *
 * Docs: https://api-docs.zoominfo.com/
 */

import type { ZoomInfoContact, ZoomInfoCompany } from "./types";

// ─── Auth ─────────────────────────────────────────────────────────────────────

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(
  username: string,
  clientId: string,
  privateKey: string
): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }

  // Build a minimal JWT signed with the RSA private key
  const { createSign } = await import("crypto");
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ iss: username, iat: Math.floor(Date.now() / 1000) })
  ).toString("base64url");
  const signingInput = `${header}.${payload}`;
  const sign = createSign("RSA-SHA256");
  sign.update(signingInput);
  const signature = sign.sign(privateKey, "base64url");
  const jwt = `${signingInput}.${signature}`;

  const res = await fetch("https://api.zoominfo.com/authenticate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, client_id: clientId, token: jwt }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`ZoomInfo auth failed: ${res.status} ${text}`);
  }

  const data = await res.json();
  cachedToken = {
    token: data.jwt,
    expiresAt: Date.now() + 60 * 60 * 1000, // 1 hr
  };
  return cachedToken.token;
}

// ─── Contact Enrichment ───────────────────────────────────────────────────────

const CONTACT_OUTPUT_FIELDS = [
  "id",
  "firstName",
  "lastName",
  "email",
  "phone",
  "mobilePhone",
  "jobTitle",
  "jobFunction",
  "managementLevel",
  "department",
  "linkedInUrl",
  "city",
  "state",
  "country",
  "zipCode",
  "hasCanadaProfile",
];

const COMPANY_OUTPUT_FIELDS = [
  "id",
  "name",
  "website",
  "ticker",
  "industry",
  "subIndustry",
  "employeeCount",
  "employeeRange",
  "revenue",
  "revenueRange",
  "hqAddress",
  "hqCity",
  "hqState",
  "hqCountry",
  "hqZip",
  "hqPhone",
  "linkedInUrl",
  "sicCode",
  "naicsCode",
  "techAttributeName",
  "founded",
  "shortDescription",
];

export interface EnrichResult {
  contact?: ZoomInfoContact;
  company?: ZoomInfoCompany;
  contactFound: boolean;
  companyFound: boolean;
}

interface EnrichInput {
  email: string;
  firstName?: string;
  lastName?: string;
  company?: string;
  website?: string;
}

// ─── Live API ─────────────────────────────────────────────────────────────────

async function enrichLive(
  input: EnrichInput,
  token: string
): Promise<EnrichResult> {
  const matchInput: Record<string, string> = { email: input.email };
  if (input.firstName) matchInput.firstName = input.firstName;
  if (input.lastName) matchInput.lastName = input.lastName;
  if (input.company) matchInput.companyName = input.company;
  if (input.website) matchInput.companyWebsite = input.website;

  const res = await fetch("https://api.zoominfo.com/enrich/contact", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      matchPersonInput: [matchInput],
      outputFields: CONTACT_OUTPUT_FIELDS,
      companyOutputFields: COMPANY_OUTPUT_FIELDS,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`ZoomInfo enrich/contact failed: ${res.status} ${text}`);
  }

  const data = await res.json();
  const result = data?.data?.result?.[0];

  if (!result || result.matchStatus === "No Match") {
    return { contactFound: false, companyFound: false };
  }

  const contactData = result?.data?.[0] || {};
  const companyData = result?.company?.[0] || {};

  const contact: ZoomInfoContact = {
    ziContactId: contactData.id,
    firstName: contactData.firstName,
    lastName: contactData.lastName,
    email: contactData.email,
    phone: contactData.phone,
    mobilePhone: contactData.mobilePhone,
    jobTitle: contactData.jobTitle,
    jobFunction: contactData.jobFunction,
    managementLevel: contactData.managementLevel,
    department: contactData.department,
    linkedInUrl: contactData.linkedInUrl,
    city: contactData.city,
    state: contactData.state,
    country: contactData.country,
    zipCode: contactData.zipCode,
    hasCanadaProfile: contactData.hasCanadaProfile,
  };

  const company: ZoomInfoCompany = {
    ziCompanyId: companyData.id,
    name: companyData.name,
    website: companyData.website,
    ticker: companyData.ticker,
    industry: companyData.industry,
    subIndustry: companyData.subIndustry,
    employeeCount: companyData.employeeCount,
    employeeRange: companyData.employeeRange,
    revenue: companyData.revenue,
    revenueRange: companyData.revenueRange,
    hqAddress: companyData.hqAddress,
    hqCity: companyData.hqCity,
    hqState: companyData.hqState,
    hqCountry: companyData.hqCountry,
    hqZip: companyData.hqZip,
    hqPhone: companyData.hqPhone,
    linkedInUrl: companyData.linkedInUrl,
    sicCode: companyData.sicCode,
    naicsCode: companyData.naicsCode,
    technologies: companyData.techAttributeName
      ? (Array.isArray(companyData.techAttributeName)
          ? companyData.techAttributeName
          : [companyData.techAttributeName])
      : [],
    founded: companyData.founded,
    description: companyData.shortDescription,
  };

  return {
    contact: Object.values(contact).some(Boolean) ? contact : undefined,
    company: Object.values(company).some(Boolean) ? company : undefined,
    contactFound: !!contact.ziContactId,
    companyFound: !!company.ziCompanyId,
  };
}

// ─── Mock API ─────────────────────────────────────────────────────────────────

const MOCK_INDUSTRIES = [
  "Software",
  "Financial Services",
  "Healthcare",
  "Manufacturing",
  "Retail",
  "Telecommunications",
  "Business Services",
  "Education",
  "Government",
  "Media & Internet",
];

const MOCK_SUB_INDUSTRIES: Record<string, string[]> = {
  Software: ["SaaS", "CRM", "ERP", "Security", "Analytics"],
  "Financial Services": ["Banking", "Insurance", "Investment Management", "Fintech"],
  Healthcare: ["Health IT", "Medical Devices", "Biotech", "Pharma"],
  Manufacturing: ["Automotive", "Aerospace", "Consumer Goods", "Electronics"],
};

const MOCK_MANAGEMENT_LEVELS = [
  "C-Level",
  "VP",
  "Director",
  "Manager",
  "Individual Contributor",
];

const MOCK_DEPARTMENTS = [
  "Information Technology",
  "Sales",
  "Marketing",
  "Finance",
  "Operations",
  "Human Resources",
  "Engineering",
  "Product Management",
];

const MOCK_EMPLOYEE_RANGES = [
  "11-50",
  "51-200",
  "201-500",
  "501-1000",
  "1001-5000",
  "5001-10000",
  "10001+",
];

const MOCK_REVENUE_RANGES = [
  "$10M-$50M",
  "$50M-$100M",
  "$100M-$500M",
  "$500M-$1B",
  "> $1B",
];

const MOCK_STATES = [
  "CA", "NY", "TX", "FL", "WA", "IL", "MA", "GA", "CO", "NC",
];

const MOCK_CITIES: Record<string, string> = {
  CA: "San Francisco",
  NY: "New York",
  TX: "Austin",
  FL: "Miami",
  WA: "Seattle",
  IL: "Chicago",
  MA: "Boston",
  GA: "Atlanta",
  CO: "Denver",
  NC: "Charlotte",
};

const MOCK_TECH_STACKS = [
  ["Salesforce", "Slack", "AWS", "Snowflake"],
  ["HubSpot", "Google Workspace", "Azure", "Databricks"],
  ["SAP", "Oracle", "Microsoft 365", "Tableau"],
  ["Marketo", "Salesforce", "GCP", "Looker"],
];

/** Deterministic "random" based on a seed string */
function seededIndex(seed: string, arrayLen: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % arrayLen;
}

function mockEnrich(input: EnrichInput): EnrichResult {
  const seed = input.email.toLowerCase();
  const domain = input.email.split("@")[1] || "example.com";
  const companyName = input.company || domain.split(".")[0].replace(/-/g, " ");

  // ~15% chance of "not found"
  const notFound = seededIndex(seed + "found", 7) === 0;
  if (notFound) {
    return { contactFound: false, companyFound: false };
  }

  const industryIdx = seededIndex(domain, MOCK_INDUSTRIES.length);
  const industry = MOCK_INDUSTRIES[industryIdx];
  const subIndustries = MOCK_SUB_INDUSTRIES[industry] || ["General"];
  const subIndustry = subIndustries[seededIndex(seed, subIndustries.length)];
  const stateIdx = seededIndex(domain, MOCK_STATES.length);
  const state = MOCK_STATES[stateIdx];
  const city = MOCK_CITIES[state] || "Unknown City";
  const mgmtLevel = MOCK_MANAGEMENT_LEVELS[seededIndex(seed + "mgmt", MOCK_MANAGEMENT_LEVELS.length)];
  const department = MOCK_DEPARTMENTS[seededIndex(seed + "dept", MOCK_DEPARTMENTS.length)];
  const techStack = MOCK_TECH_STACKS[seededIndex(domain, MOCK_TECH_STACKS.length)];
  const empRange = MOCK_EMPLOYEE_RANGES[seededIndex(domain + "emp", MOCK_EMPLOYEE_RANGES.length)];
  const revRange = MOCK_REVENUE_RANGES[seededIndex(domain + "rev", MOCK_REVENUE_RANGES.length)];

  const contact: ZoomInfoContact = {
    ziContactId: `ZI-C-${seed.slice(0, 8).replace(/[^a-z0-9]/g, "").toUpperCase()}`,
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: `+1${String(5550000000 + seededIndex(seed, 9999999)).slice(0, 10)}`,
    mobilePhone: `+1${String(6660000000 + seededIndex(seed + "mob", 9999999)).slice(0, 10)}`,
    jobTitle: input.title || `${mgmtLevel === "C-Level" ? "Chief" : mgmtLevel} of ${department}`,
    jobFunction: department,
    managementLevel: mgmtLevel,
    department,
    linkedInUrl: `https://linkedin.com/in/${(input.firstName || "").toLowerCase()}-${(input.lastName || "").toLowerCase()}-${seededIndex(seed, 999999)}`,
    city,
    state,
    country: "United States",
    zipCode: String(90000 + seededIndex(seed + "zip", 9999)),
  };

  const company: ZoomInfoCompany = {
    ziCompanyId: `ZI-CO-${domain.replace(/\./g, "").toUpperCase().slice(0, 8)}`,
    name: companyName.charAt(0).toUpperCase() + companyName.slice(1),
    website: input.website || `https://www.${domain}`,
    industry,
    subIndustry,
    employeeCount: parseInt(empRange.split("-")[0].replace("+", "").replace(",", "")) * 2,
    employeeRange: empRange,
    revenueRange: revRange,
    hqAddress: `${100 + seededIndex(domain, 900)} Main Street`,
    hqCity: city,
    hqState: state,
    hqCountry: "United States",
    hqZip: String(90000 + seededIndex(domain + "hqzip", 9999)),
    hqPhone: `+1${String(8880000000 + seededIndex(domain, 9999999)).slice(0, 10)}`,
    linkedInUrl: `https://linkedin.com/company/${domain.split(".")[0]}`,
    technologies: techStack,
    founded: 1990 + seededIndex(domain + "yr", 34),
  };

  return {
    contact,
    company,
    contactFound: true,
    companyFound: true,
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface ZoomInfoClientConfig {
  mockMode: boolean;
  clientId?: string;
  username?: string;
  privateKey?: string;
}

export async function enrichContact(
  input: EnrichInput,
  config: ZoomInfoClientConfig
): Promise<EnrichResult> {
  if (config.mockMode) {
    // Simulate network latency in mock mode
    await new Promise((r) => setTimeout(r, 150 + Math.random() * 200));
    return mockEnrich(input);
  }

  if (!config.clientId || !config.username || !config.privateKey) {
    throw new Error(
      "ZoomInfo credentials not configured. Set ZOOMINFO_CLIENT_ID, ZOOMINFO_USERNAME, and ZOOMINFO_PRIVATE_KEY, or enable mock mode."
    );
  }

  const token = await getAccessToken(config.username, config.clientId, config.privateKey);
  return enrichLive(input, token);
}
