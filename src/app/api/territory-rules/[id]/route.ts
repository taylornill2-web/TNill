import { NextRequest, NextResponse } from "next/server";
import { getRuleById, saveRule, deleteRule } from "@/lib/store";
import { validateRule } from "@/lib/territory";

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const rule = getRuleById(params.id);
  if (!rule) return NextResponse.json({ ok: false, error: "Rule not found" }, { status: 404 });
  return NextResponse.json({ ok: true, data: rule });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const rule = getRuleById(params.id);
  if (!rule) return NextResponse.json({ ok: false, error: "Rule not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const errors = validateRule({ ...rule, ...body });
  if (errors.length) {
    return NextResponse.json({ ok: false, error: errors.join(" ") }, { status: 400 });
  }

  const updated = { ...rule, ...body, id: rule.id, createdAt: rule.createdAt, updatedAt: new Date().toISOString() };
  saveRule(updated);
  return NextResponse.json({ ok: true, data: updated });
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  deleteRule(params.id);
  return NextResponse.json({ ok: true });
}
