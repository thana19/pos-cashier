import { NextRequest, NextResponse } from "next/server"
import { getCloudflareContext } from "@opennextjs/cloudflare"

function getD1() {
  const { env } = getCloudflareContext({ async: false })
  return (env as Record<string, unknown>).DB as D1Database
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const shopId = searchParams.get("shop_id")
  const q = searchParams.get("q") ?? ""
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "100"), 200)

  if (!shopId) return NextResponse.json({ error: "shop_id required" }, { status: 400 })

  try {
    const d1 = getD1()
    const search = `%${q}%`
    const result = await d1.prepare(`
      SELECT p.id, p.barcode, p.name, p.unit_price, p.image_url,
             p.category_id, c.name AS category_name,
             COALESCE(sl.qty, 0) AS stock_qty
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN stock_levels sl ON sl.product_id = p.id AND sl.shop_id = p.shop_id
      WHERE p.shop_id = ? AND p.is_active = 1
        AND (p.name LIKE ? OR p.barcode LIKE ?)
      ORDER BY p.name ASC
      LIMIT ?
    `).bind(shopId, search, search, limit).all()

    return NextResponse.json({ data: result.results })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
