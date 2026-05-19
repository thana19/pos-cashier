import { NextRequest, NextResponse } from "next/server"
import { getCloudflareContext } from "@opennextjs/cloudflare"

function getD1() {
  const { env } = getCloudflareContext({ async: false })
  return (env as Record<string, unknown>).DB as D1Database
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const shopId = searchParams.get("shop_id")
  const date = searchParams.get("date") // YYYY-MM-DD
  const status = searchParams.get("status")

  if (!shopId) return NextResponse.json({ error: "shop_id required" }, { status: 400 })

  try {
    const d1 = getD1()
    const conditions: string[] = ["o.shop_id = ?"]
    const binds: unknown[] = [shopId]

    if (date) { conditions.push("date(o.created_at) = ?"); binds.push(date) }
    if (status) { conditions.push("o.status = ?"); binds.push(status) }

    const result = await d1.prepare(`
      SELECT o.id, o.order_type, o.status, o.subtotal,
             o.discount_amount, o.total_amount, o.note,
             o.created_at, o.table_id, t.name AS table_name,
             o.member_id, m.full_name AS member_name
      FROM orders o
      LEFT JOIN tables t ON o.table_id = t.id
      LEFT JOIN members m ON o.member_id = m.id
      WHERE ${conditions.join(" AND ")}
      ORDER BY o.created_at DESC
    `).bind(...binds).all()

    return NextResponse.json({ data: result.results })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as { shop_id: string; order_type?: string; table_id?: string; member_id?: string; items?: Item[]; note?: string }
    const { shop_id, order_type, table_id, member_id, items, note } = body
    if (!shop_id) return NextResponse.json({ error: "shop_id required" }, { status: 400 })

    const d1 = getD1()
    const now = new Date().toISOString()
    const orderId = crypto.randomUUID()

    type Item = { product_id: string; qty: number; unit_price: number; discount?: number; note?: string }
    const lineItems: Item[] = (items as Item[]) ?? []
    const subtotal = lineItems.reduce((s: number, it: Item) => s + (it.unit_price * it.qty - (it.discount ?? 0)), 0)

    const stmts = [
      d1.prepare(`
        INSERT INTO orders (id, shop_id, order_type, table_id, member_id,
          status, subtotal, discount_amount, tax_amount, total_amount, note, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 'open', ?, 0, 0, ?, ?, ?, ?)
      `).bind(orderId, shop_id, order_type ?? "retail", table_id ?? null, member_id ?? null,
        subtotal, subtotal, note ?? null, now, now),
    ]

    for (const it of lineItems) {
      const itemTotal = it.unit_price * it.qty - (it.discount ?? 0)
      stmts.push(
        d1.prepare(`
          INSERT INTO order_items (id, order_id, product_id, qty, unit_price, discount, total, note)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(crypto.randomUUID(), orderId, it.product_id, it.qty,
          it.unit_price, it.discount ?? 0, itemTotal, it.note ?? null)
      )
    }

    await d1.batch(stmts)

    return NextResponse.json({ data: { id: orderId, status: "open", total_amount: subtotal } }, { status: 201 })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
