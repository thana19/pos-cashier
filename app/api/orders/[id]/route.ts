import { NextRequest, NextResponse } from "next/server"
import { getCloudflareContext } from "@opennextjs/cloudflare"

function getD1() {
  const { env } = getCloudflareContext({ async: false })
  return (env as Record<string, unknown>).DB as D1Database
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { searchParams } = new URL(req.url)
  const shopId = searchParams.get("shop_id")
  if (!shopId) return NextResponse.json({ error: "shop_id required" }, { status: 400 })

  try {
    const d1 = getD1()
    const [order, items] = await d1.batch([
      d1.prepare(`
        SELECT o.*, t.name AS table_name, m.full_name AS member_name
        FROM orders o
        LEFT JOIN tables t ON o.table_id = t.id
        LEFT JOIN members m ON o.member_id = m.id
        WHERE o.id = ? AND o.shop_id = ?
      `).bind(id, shopId),
      d1.prepare(`
        SELECT oi.*, p.name AS product_name, p.barcode
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?
      `).bind(id),
    ])

    if (!order.results.length) return NextResponse.json({ error: "not found" }, { status: 404 })

    return NextResponse.json({ data: { ...(order.results[0] as Record<string, unknown>), items: items.results } })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    type Item = { product_id: string; qty: number; unit_price: number; discount?: number; note?: string }
    const body = await req.json() as { shop_id: string; items?: Item[]; discount_amount?: number; note?: string; member_id?: string }
    const { shop_id, items, discount_amount, note, member_id } = body
    if (!shop_id) return NextResponse.json({ error: "shop_id required" }, { status: 400 })

    const d1 = getD1()
    const now = new Date().toISOString()

    const stmts: D1PreparedStatement[] = []

    if (items !== undefined) {
      stmts.push(d1.prepare("DELETE FROM order_items WHERE order_id = ?").bind(id))

      for (const it of (items ?? [])) {
        const itemTotal = it.unit_price * it.qty - (it.discount ?? 0)
        stmts.push(
          d1.prepare(`
            INSERT INTO order_items (id, order_id, product_id, qty, unit_price, discount, total, note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(crypto.randomUUID(), id, it.product_id, it.qty,
            it.unit_price, it.discount ?? 0, itemTotal, it.note ?? null)
        )
      }

      const subtotal = (items ?? []).reduce((s: number, it: Item) =>
        s + (it.unit_price * it.qty - (it.discount ?? 0)), 0)
      const disc = discount_amount ?? 0
      const total = subtotal - disc

      stmts.push(
        d1.prepare(`
          UPDATE orders SET subtotal = ?, discount_amount = ?, total_amount = ?,
            note = COALESCE(?, note), member_id = COALESCE(?, member_id), updated_at = ?
          WHERE id = ? AND shop_id = ?
        `).bind(subtotal, disc, total, note ?? null, member_id ?? null, now, id, shop_id)
      )
    } else {
      const sets: string[] = ["updated_at = ?"]
      const vals: unknown[] = [now]
      if (discount_amount !== undefined) { sets.push("discount_amount = ?"); vals.push(discount_amount) }
      if (note !== undefined) { sets.push("note = ?"); vals.push(note) }
      if (member_id !== undefined) { sets.push("member_id = ?"); vals.push(member_id) }
      vals.push(id, shop_id)
      stmts.push(d1.prepare(`UPDATE orders SET ${sets.join(", ")} WHERE id = ? AND shop_id = ?`).bind(...vals))
    }

    await d1.batch(stmts)
    return NextResponse.json({ success: true })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
