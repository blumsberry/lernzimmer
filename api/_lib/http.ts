/* Общее для всех функций API: ответы, ключ пользователя. */
import { createHash, randomBytes } from "node:crypto"
import { db } from "./db.js"

export const json = (data: unknown, init: ResponseInit & { cache?: string } = {}): Response => {
  const headers = new Headers(init.headers)
  headers.set("Content-Type", "application/json; charset=utf-8")
  headers.set("Cache-Control", init.cache ?? "no-store")
  return new Response(JSON.stringify(data), { ...init, headers })
}

export const fail = (status: number, error: string): Response => json({ error }, { status })

export const hashKey = (key: string): string => createHash("sha256").update(key).digest("hex")

/** Личный ключ: 24 случайных байта. В базе хранится только его sha256. */
export const newKey = (): string => "lz-" + randomBytes(24).toString("base64url")

export interface User { id: string; name: string }

/** Пользователь по заголовку «Authorization: Bearer <ключ>» (или null). */
export async function userFrom(request: Request): Promise<User | null> {
  const m = /^Bearer\s+(lz-[A-Za-z0-9_-]{20,64})$/.exec(request.headers.get("authorization") ?? "")
  if (!m) return null
  const rows = await db()("UPDATE lz_users SET seen_at = now() WHERE key_hash = $1 RETURNING id, name", [hashKey(m[1]!)])
  const r = rows[0]
  return r ? { id: String(r.id), name: String(r.name) } : null
}

export async function readJson<T>(request: Request, maxBytes = 2_000_000): Promise<T | null> {
  const text = await request.text()
  if (text.length > maxBytes) return null
  try {
    return JSON.parse(text) as T
  } catch {
    return null
  }
}
