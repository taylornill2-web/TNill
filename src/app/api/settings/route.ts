import { NextRequest, NextResponse } from "next/server";
import { getSettings, saveSettings } from "@/lib/store";

export async function GET() {
  const settings = getSettings();
  // Never expose private key in response
  return NextResponse.json({
    ok: true,
    data: {
      ...settings,
      zoomInfoPrivateKey: settings.zoomInfoPrivateKey ? "••••••••" : "",
    },
  });
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  // Don't overwrite private key if placeholder was sent back
  if (body.zoomInfoPrivateKey === "••••••••") {
    delete body.zoomInfoPrivateKey;
  }
  saveSettings(body);
  return NextResponse.json({ ok: true });
}
