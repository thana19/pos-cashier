import { NextRequest, NextResponse } from "next/server"
import { getCloudflareContext } from "@opennextjs/cloudflare"

function getD1() {
  const { env } = getCloudflareContext({ async: false })
  return (env as Record<string, unknown>).DB as D1Database
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const shopId = searchParams.get("shop_id")
  if (!shopId) return NextResponse.json({ error: "shop_id required" }, { status: 400 })

  try {
    const d1 = getD1()
    const result = await d1.prepare(
      "SELECT id, bank_name, account_name, account_no FROM payment_accounts WHERE shop_id = ? AND is_active = 1"
    ).bind(shopId).all()
    return NextResponse.json({ data: result.results })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
