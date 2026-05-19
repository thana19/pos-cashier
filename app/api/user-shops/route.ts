import { NextRequest, NextResponse } from "next/server"
import { getCloudflareContext } from "@opennextjs/cloudflare"
import { createAuth } from "@/lib/auth"

function getD1() {
  const { env } = getCloudflareContext({ async: false })
  return (env as Record<string, unknown>).DB as D1Database
}

export async function GET(req: NextRequest) {
  try {
    const { env } = getCloudflareContext({ async: false })
    const auth = createAuth((env as Record<string, unknown>).DB as D1Database)
    const session = await auth.api.getSession({ headers: req.headers })
    if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

    const d1 = getD1()
    const result = await d1.prepare(`
      SELECT s.id, s.name
      FROM users_shops us
      JOIN shops s ON us.shop_id = s.id
      WHERE us.user_id = ? AND us.is_active = 1 AND s.is_active = 1
      ORDER BY s.name ASC
    `).bind(session.user.id).all()

    // Fallback: if user has no shops assigned, show all active shops (first-time admin)
    if (!result.results.length) {
      const allShops = await d1.prepare(
        "SELECT id, name FROM shops WHERE is_active = 1 ORDER BY name ASC"
      ).all()
      return NextResponse.json({ data: allShops.results })
    }

    return NextResponse.json({ data: result.results })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
