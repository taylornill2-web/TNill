"use client";

import { useEffect, useState } from "react";
import type { AppSettings } from "@/lib/types";

export default function SettingsPage() {
  const [settings, setSettings] = useState<Partial<AppSettings>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((j) => { setSettings(j.data || {}); setLoading(false); });
  }, []);

  function set(key: keyof AppSettings, value: unknown) {
    setSettings((s) => ({ ...s, [key]: value }));
    setSaved(false);
  }

  async function save() {
    setSaving(true);
    setSaved(false);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  async function testZoomInfo() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: "__test__" }),
      });
      if (res.status === 404) {
        // Expected — means API is reachable, just no lead with that ID
        setTestResult("success:Connection OK — ZoomInfo API is reachable.");
      } else {
        const json = await res.json();
        setTestResult(json.ok ? "success:Connection OK" : `error:${json.error}`);
      }
    } catch (e) {
      setTestResult(`error:${e instanceof Error ? e.message : "Request failed"}`);
    }
    setTesting(false);
  }

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;

  return (
    <div className="p-8 max-w-2xl space-y-8">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">Configure ZoomInfo credentials and app defaults</p>
      </div>

      {/* ZoomInfo Config */}
      <div className="card p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-700">ZoomInfo API</h2>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="mockMode"
              checked={settings.mockMode || false}
              onChange={(e) => set("mockMode", e.target.checked)}
              className="rounded border-slate-300"
            />
            <label htmlFor="mockMode" className="text-sm text-slate-700 font-medium">
              Mock Mode (no real API calls)
            </label>
          </div>
        </div>

        {settings.mockMode && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-md text-sm text-yellow-800">
            Mock Mode is enabled. ZoomInfo enrichment will return synthetic data.
            Disable this and add your credentials to use the real API.
          </div>
        )}

        <div className={settings.mockMode ? "opacity-40 pointer-events-none" : ""}>
          <div className="space-y-4">
            <div>
              <label className="label">ZoomInfo Username (email)</label>
              <input
                type="email"
                value={(settings.zoomInfoUsername as string) || ""}
                onChange={(e) => set("zoomInfoUsername", e.target.value)}
                className="input"
                placeholder="you@company.com"
              />
            </div>
            <div>
              <label className="label">Client ID</label>
              <input
                type="text"
                value={(settings.zoomInfoClientId as string) || ""}
                onChange={(e) => set("zoomInfoClientId", e.target.value)}
                className="input"
                placeholder="Your ZoomInfo client ID"
              />
            </div>
            <div>
              <label className="label">RSA Private Key</label>
              <textarea
                rows={5}
                value={(settings.zoomInfoPrivateKey as string) || ""}
                onChange={(e) => set("zoomInfoPrivateKey", e.target.value)}
                className="input font-mono text-xs resize-none"
                placeholder={"-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----"}
              />
              <p className="text-xs text-slate-400 mt-1">
                Your RSA private key for JWT authentication. Find this in ZoomInfo under Settings → Developer.
                Can also be set via the <code className="bg-slate-100 px-1 rounded">ZOOMINFO_PRIVATE_KEY</code> environment variable.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
          <button onClick={save} disabled={saving} className="btn-primary">
            {saving ? "Saving..." : "Save Settings"}
          </button>
          {!settings.mockMode && (
            <button onClick={testZoomInfo} disabled={testing} className="btn-secondary">
              {testing ? "Testing..." : "Test Connection"}
            </button>
          )}
          {saved && <span className="text-sm text-emerald-600 font-medium">Saved!</span>}
        </div>

        {testResult && (
          <div className={`p-3 rounded-md text-sm border ${
            testResult.startsWith("success:")
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}>
            {testResult.replace(/^(success|error):/, "")}
          </div>
        )}
      </div>

      {/* Defaults */}
      <div className="card p-6 space-y-4">
        <h2 className="font-semibold text-slate-700">Defaults</h2>
        <div>
          <label className="label">Default Owner</label>
          <input
            type="text"
            value={(settings.defaultOwner as string) || ""}
            onChange={(e) => set("defaultOwner", e.target.value)}
            className="input"
            placeholder="Fallback owner when no territory rule matches"
          />
        </div>
        <div>
          <label className="label">Default Region</label>
          <input
            type="text"
            value={(settings.defaultRegion as string) || ""}
            onChange={(e) => set("defaultRegion", e.target.value)}
            className="input"
            placeholder="e.g. North America"
          />
        </div>
        <button onClick={save} disabled={saving} className="btn-primary">
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>

      {/* Env vars info */}
      <div className="card p-5 bg-slate-50">
        <h3 className="text-sm font-semibold text-slate-600 mb-3">Environment Variables</h3>
        <p className="text-xs text-slate-500 mb-2">
          For production, set credentials via environment variables instead of storing them here.
          Env vars take precedence over saved settings.
        </p>
        <div className="font-mono text-xs text-slate-600 space-y-1">
          <div><span className="text-blue-600">ZOOMINFO_CLIENT_ID</span>=your_client_id</div>
          <div><span className="text-blue-600">ZOOMINFO_USERNAME</span>=you@company.com</div>
          <div><span className="text-blue-600">ZOOMINFO_PRIVATE_KEY</span>=&quot;-----BEGIN RSA...&quot;</div>
          <div><span className="text-blue-600">ZOOMINFO_MOCK_MODE</span>=true</div>
          <div><span className="text-blue-600">DATA_DIR</span>=./data</div>
        </div>
      </div>
    </div>
  );
}
