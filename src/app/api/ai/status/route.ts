import { NextResponse } from "next/server";
import { getPublicAiStatus } from "@/lib/ai/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getPublicAiStatus(), {
    headers: { "Cache-Control": "no-store" },
  });
}
