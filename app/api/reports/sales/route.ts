import { NextRequest, NextResponse } from "next/server"
import { getCloudflareContext } from "@opennextjs/cloudflare"

function getD1() {
  const { env } = getCloudflareContext({ async: false })
  return (env as Record<string, unknown>).DB as D1Database
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const shopId = searchParams.get("shop_id")
  const date = searchParams.get("date") ?? new Date().toISOString().slice(0, 10)

  if (!shopId) return NextResponse.json({ error: "shop_id required" }, { status: 400 })

  try {
    const d1 = getD1()

    const [summary, byMethod, topProducts, byHour] = await d1.batch([
      // Overall summary
      d1.prepare(`
        SELECT
          COUNT(*) AS order_count,
          COALESCE(SUM(total_amount), 0) AS revenue,
          COALESCE(SUM(discount_amount), 0) AS total_discount,
          COALESCE(AVG(total_amount), 0) AS avg_order
        FROM orders
        WHERE shop_id = ? AND status = 'paid' AND date(created_at) = ?
      `).bind(shopId, date),

      // Payment method breakdown
      d1.prepare(`
        SELECT method, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total
        FROM payments
        WHERE shop_id = ? AND date(created_at) = ?
        GROUP BY method
      `).bind(shopId, date),

      // Top 10 products
      d1.prepare(`
        SELECT p.name, SUM(oi.qty) AS qty_sold, SUM(oi.total) AS revenue
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        JOIN products p ON oi.product_id = p.id
        WHERE o.shop_id = ? AND o.status = 'paid' AND date(o.created_at) = ?
        GROUP BY oi.product_id, p.name
        ORDER BY qty_sold DESC
        LIMIT 10
      `).bind(shopId, date),

      // Hourly sales
      d1.prepare(`
        SELECT strftime('%H', created_at) AS hour,
               COUNT(*) AS order_count,
               COALESCE(SUM(total_amount), 0) AS revenue
        FROM orders
        WHERE shop_id = ? AND status = 'paid' AND date(created_at) = ?
        GROUP BY hour
        ORDER BY hour
      `).bind(shopId, date),
    ])

    return NextResponse.json({
      date,
      summary: summary.results[0],
      by_method: byMethod.results,
      top_products: topProducts.results,
      by_hour: byHour.results,
    })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
