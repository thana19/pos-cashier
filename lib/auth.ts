import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { drizzle } from "drizzle-orm/d1"
import * as schema from "@/db/schema"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _cachedAuth: any = null
let _cachedD1: D1Database | null = null

function buildAuth(d1: D1Database) {
  const db = drizzle(d1, { schema })
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: { enabled: true },
    secret: process.env.BETTER_AUTH_SECRET ?? "dev-secret-change-in-production",
    baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    trustedOrigins: [
      "https://pos-cashier-uat.thana-j.workers.dev",
      "https://pos.thana.in.th",
    ],
  })
}

export function createAuth(d1: D1Database): ReturnType<typeof buildAuth> {
  if (_cachedAuth && _cachedD1 === d1) return _cachedAuth as ReturnType<typeof buildAuth>
  _cachedAuth = buildAuth(d1)
  _cachedD1 = d1
  return _cachedAuth as ReturnType<typeof buildAuth>
}

export type Auth = ReturnType<typeof createAuth>
