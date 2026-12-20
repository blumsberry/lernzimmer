/* Подключение к базе. На Vercel — Neon по HTTP (DATABASE_URL), в тестах и локально — подставленная функция. */
import { neon } from "@neondatabase/serverless"

export type Row = Record<string, unknown>
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>

let current: Query | null = null

/** Для локального сервера и тестов: свой исполнитель запросов (например, PGlite). */
export function setQuery(q: Query): void {
  current = q
}

export function db(): Query {
  if (current) return current
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("DATABASE_URL is not set")
  const sql = neon(url)
  current = (text, params) => sql.query(text, params ?? []) as Promise<Row[]>
  return current
}
