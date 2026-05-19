import { NextRequest, NextResponse } from "next/server"
import { getCloudflareContext } from "@opennextjs/cloudflare"

function getD1() {
  const { env } = getCloudflareContext({ async: false })
  return (env as Record<string, unknown>).DB as D1Database
}

type PaymentInput = {
  method: string        // 'cash' | 'transfer' | 'qr' | 'half_half'
  amount: number
  tendered?: number
  change_amount?: number
  ref?: string
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  try {
    const { shop_id, payments } = await req.json() as {
      shop_id: string
      payments: PaymentInput[]
    }
    if (!shop_id || !payments?.length) {
      return NextResponse.json({ error: "shop_id and payments required" }, { status: 400 })
    }

    const d1 = getD1()
    const now = new Date().toISOString()

    // Load order + items
    const [orderRes, itemsRes] = await d1.batch([
      d1.prepare("SELECT * FROM orders WHERE id = ? AND shop_id = ? AND status = 'open'").bind(id, shop_id),
      d1.prepare("SELECT * FROM order_items WHERE order_id = ?").bind(id),
    ])

    if (!orderRes.results.length) {
      return NextResponse.json({ error: "order not found or already paid" }, { status: 404 })
    }

    const stmts: D1PreparedStatement[] = []

    // 1. Mark order as paid
    stmts.push(
      d1.prepare("UPDATE orders SET status = 'paid', updated_at = ? WHERE id = ?").bind(now, id)
    )

    // 2. Insert payment records
    for (const p of payments) {
      stmts.push(
        d1.prepare(`
          INSERT INTO payments (id, order_id, shop_id, method, amount, tendered, change_amount, ref, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(crypto.randomUUID(), id, shop_id, p.method, p.amount,
          p.tendered ?? null, p.change_amount ?? null, p.ref ?? null, now)
      )
    }

    // 3. Deduct stock + insert stock_movements per item
    type OrderItem = { product_id: string; qty: number; unit_price: number }
    for (const item of itemsRes.results as OrderItem[]) {
      stmts.push(
        d1.prepare(`
          INSERT INTO stock_levels (id, shop_id, product_id, qty, updated_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(shop_id, product_id)
          DO UPDATE SET qty = qty - ?, updated_at = ?
        `).bind(crypto.randomUUID(), shop_id, item.product_id, -item.qty, now, item.qty, now)
      )
      stmts.push(
        d1.prepare(`
          INSERT INTO stock_movements (id, shop_id, product_id, type, qty, unit_cost, ref_id, created_at)
          VALUES (?, ?, ?, 'sale', ?, ?, ?, ?)
        `).bind(crypto.randomUUID(), shop_id, item.product_id, item.qty, item.unit_price, id, now)
      )
    }

    // 4. Free table if dine-in order
    const order = orderRes.results[0] as { table_id?: string; order_type: string }
    if (order.order_type === "dine_in" && order.table_id) {
      // table status is derived from open orders, so no separate update needed
      // (the table query checks for open orders — now that order is 'paid', table shows as free)
    }

    await d1.batch(stmts)

    return NextResponse.json({ success: true, order_id: id })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
