import { NextResponse } from "next/server"
import { getCloudflareContext } from "@opennextjs/cloudflare"
import { createAuth } from "@/lib/auth"

function getAuth() {
  const { env } = getCloudflareContext({ async: false })
  return createAuth((env as Record<string, unknown>).DB as D1Database)
}

export async function GET(req: Request) {
  try {
    return getAuth().handler(req)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    return getAuth().handler(req)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
