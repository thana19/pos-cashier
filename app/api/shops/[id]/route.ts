import { NextRequest, NextResponse } from "next/server"
import { getCloudflareContext } from "@opennextjs/cloudflare"

function getD1() {
  const { env } = getCloudflareContext({ async: false })
  return (env as Record<string, unknown>).DB as D1Database
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const d1 = getD1()
    const shop = await d1.prepare("SELECT id, name, address, phone, logo_url FROM shops WHERE id = ?").bind(id).first()
    if (!shop) return NextResponse.json({ error: "not found" }, { status: 404 })
    return NextResponse.json({ data: shop })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
