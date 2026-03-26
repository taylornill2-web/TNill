/**
 * File-based JSON data store for the Lead Tagger app.
 * All data is persisted in /data/*.json files.
 * Functions are synchronous-safe for use in Next.js API routes.
 */

import fs from "fs";
import path from "path";
import type { Lead, TerritoryRule, ImportBatch, AppSettings } from "./types";

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.cwd(), process.env.DATA_DIR)
  : path.resolve(process.cwd(), "data");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJson<T>(filename: string, fallback: T): T {
  ensureDataDir();
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(filename: string, data: T): void {
  ensureDataDir();
  const filePath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

// ─── Leads ────────────────────────────────────────────────────────────────────

export function getAllLeads(): Lead[] {
  return readJson<Lead[]>("leads.json", []);
}

export function getLeadById(id: string): Lead | undefined {
  return getAllLeads().find((l) => l.id === id);
}

export function saveLead(lead: Lead): void {
  const leads = getAllLeads();
  const idx = leads.findIndex((l) => l.id === lead.id);
  if (idx >= 0) {
    leads[idx] = lead;
  } else {
    leads.push(lead);
  }
  writeJson("leads.json", leads);
}

export function saveLeads(newLeads: Lead[]): void {
  const existing = getAllLeads();
  const map = new Map(existing.map((l) => [l.id, l]));
  for (const lead of newLeads) {
    map.set(lead.id, lead);
  }
  writeJson("leads.json", Array.from(map.values()));
}

export function deleteLead(id: string): void {
  const leads = getAllLeads().filter((l) => l.id !== id);
  writeJson("leads.json", leads);
}

export function deleteLeads(ids: string[]): void {
  const idSet = new Set(ids);
  const leads = getAllLeads().filter((l) => !idSet.has(l.id));
  writeJson("leads.json", leads);
}

// ─── Territory Rules ─────────────────────────────────────────────────────────

export function getAllRules(): TerritoryRule[] {
  return readJson<TerritoryRule[]>("territory_rules.json", []);
}

export function getRuleById(id: string): TerritoryRule | undefined {
  return getAllRules().find((r) => r.id === id);
}

export function saveRule(rule: TerritoryRule): void {
  const rules = getAllRules();
  const idx = rules.findIndex((r) => r.id === rule.id);
  if (idx >= 0) {
    rules[idx] = rule;
  } else {
    rules.push(rule);
  }
  // Keep sorted by priority
  rules.sort((a, b) => a.priority - b.priority);
  writeJson("territory_rules.json", rules);
}

export function deleteRule(id: string): void {
  const rules = getAllRules().filter((r) => r.id !== id);
  writeJson("territory_rules.json", rules);
}

// ─── Import Batches ───────────────────────────────────────────────────────────

export function getAllBatches(): ImportBatch[] {
  return readJson<ImportBatch[]>("batches.json", []);
}

export function saveBatch(batch: ImportBatch): void {
  const batches = getAllBatches();
  const idx = batches.findIndex((b) => b.id === batch.id);
  if (idx >= 0) {
    batches[idx] = batch;
  } else {
    batches.push(batch);
  }
  writeJson("batches.json", batches);
}

// ─── Settings ─────────────────────────────────────────────────────────────────

const DEFAULT_SETTINGS: AppSettings = {
  zoomInfoClientId: "",
  zoomInfoUsername: "",
  zoomInfoPrivateKey: "",
  mockMode: process.env.ZOOMINFO_MOCK_MODE === "true",
  defaultOwner: "",
  defaultRegion: "",
};

export function getSettings(): AppSettings {
  const stored = readJson<Partial<AppSettings>>("settings.json", {});
  return {
    ...DEFAULT_SETTINGS,
    // Env vars take precedence over stored settings for credentials
    zoomInfoClientId: process.env.ZOOMINFO_CLIENT_ID || stored.zoomInfoClientId || "",
    zoomInfoUsername: process.env.ZOOMINFO_USERNAME || stored.zoomInfoUsername || "",
    zoomInfoPrivateKey: process.env.ZOOMINFO_PRIVATE_KEY || stored.zoomInfoPrivateKey || "",
    mockMode:
      process.env.ZOOMINFO_MOCK_MODE === "true" ||
      stored.mockMode ||
      DEFAULT_SETTINGS.mockMode,
    defaultOwner: stored.defaultOwner || "",
    defaultRegion: stored.defaultRegion || "",
  };
}

export function saveSettings(settings: Partial<AppSettings>): void {
  const current = readJson<Partial<AppSettings>>("settings.json", {});
  writeJson("settings.json", { ...current, ...settings });
}
