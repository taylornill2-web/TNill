import { NextRequest, NextResponse } from "next/server";
import { getAllRules, saveRule } from "@/lib/store";
import { validateRule } from "@/lib/territory";
import { v4 as uuidv4 } from "uuid";
import type { TerritoryRule } from "@/lib/types";

export async function GET() {
  const rules = getAllRules().sort((a, b) => a.priority - b.priority);
  return NextResponse.json({ ok: true, data: rules });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const errors = validateRule(body);
  if (errors.length) {
    return NextResponse.json({ ok: false, error: errors.join(" ") }, { status: 400 });
  }

  const rules = getAllRules();
  const maxPriority = rules.length ? Math.max(...rules.map((r) => r.priority)) : 0;

  const rule: TerritoryRule = {
    id: uuidv4(),
    name: body.name,
    description: body.description || "",
    priority: body.priority ?? maxPriority + 10,
    enabled: body.enabled !== false,
    matchMode: body.matchMode || "all",
    conditions: body.conditions || [],
    owner: body.owner,
    ownerEmail: body.ownerEmail || "",
    team: body.team || "",
    region: body.region || "",
    segment: body.segment || "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  saveRule(rule);
  return NextResponse.json({ ok: true, data: rule }, { status: 201 });
}
