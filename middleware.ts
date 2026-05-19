import { NextRequest, NextResponse } from "next/server"
import { getCloudflareContext } from "@opennextjs/cloudflare"
import { createAuth } from "@/lib/auth"

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  try {
    const { env } = getCloudflareContext({ async: false })
    const auth = createAuth((env as Record<string, unknown>).DB as D1Database)
    const session = await auth.api.getSession({ headers: request.headers })

    if (!session && pathname !== "/login") {
      return NextResponse.redirect(new URL("/login", request.url))
    }
    if (session && pathname === "/login") {
      return NextResponse.redirect(new URL("/", request.url))
    }
  } catch {
    if (pathname !== "/login") {
      return NextResponse.redirect(new URL("/login", request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/).*)"],
}
