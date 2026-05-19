interface Env {
  DB: D1Database
  ASSETS: Fetcher
  WORKER_SELF_REFERENCE: Fetcher
  BETTER_AUTH_SECRET?: string
  BETTER_AUTH_URL?: string
}
