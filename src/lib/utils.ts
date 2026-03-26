import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Lead } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function fullName(lead: Lead) {
  return [lead.firstName, lead.lastName].filter(Boolean).join(" ") || lead.email;
}

export function displayCompany(lead: Lead): string {
  return lead.enrichedCompany?.name || lead.company || "—";
}

export function displayTitle(lead: Lead): string {
  return lead.enrichedContact?.jobTitle || lead.title || "—";
}

export function displayLocation(lead: Lead): string {
  const contact = lead.enrichedContact;
  if (contact?.city && contact?.state) return `${contact.city}, ${contact.state}`;
  if (contact?.state) return contact.state;
  if (contact?.country) return contact.country;
  const hq = lead.enrichedCompany;
  if (hq?.hqCity && hq?.hqState) return `${hq.hqCity}, ${hq.hqState}`;
  if (hq?.hqState) return hq.hqState;
  if (hq?.hqCountry) return hq.hqCountry;
  return [lead.city, lead.state, lead.country].filter(Boolean).join(", ") || "—";
}

export function emailDomain(email: string): string {
  return email.split("@")[1] || "";
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function employeeRangeFromCount(count: number): string {
  if (count < 11) return "1-10";
  if (count < 51) return "11-50";
  if (count < 201) return "51-200";
  if (count < 501) return "201-500";
  if (count < 1001) return "501-1000";
  if (count < 5001) return "1001-5000";
  if (count < 10001) return "5001-10000";
  return "10001+";
}

export const EMPLOYEE_RANGES = [
  "1-10",
  "11-50",
  "51-200",
  "201-500",
  "501-1000",
  "1001-5000",
  "5001-10000",
  "10001+",
];

export const REVENUE_RANGES = [
  "< $1M",
  "$1M-$10M",
  "$10M-$50M",
  "$50M-$100M",
  "$100M-$500M",
  "$500M-$1B",
  "> $1B",
];

export const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
  "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
  "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY",
  "DC",
];

export const MANAGEMENT_LEVELS = [
  "C-Level",
  "VP",
  "Director",
  "Manager",
  "Non-Manager",
  "Individual Contributor",
];
