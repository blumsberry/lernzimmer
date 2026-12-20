/* POST /api/register {name?} — новый человек: выдаёт личный ключ (показывается один раз, хранится на устройстве). */
import { db } from "./_lib/db.js"
import { fail, hashKey, json, newKey, readJson } from "./_lib/http.js"

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return fail(405, "method")
    const body = (await readJson<{ name?: string }>(request, 2000)) ?? {}
    const name = String(body.name ?? "").trim().slice(0, 60)
    const key = newKey()
    const rows = await db()("INSERT INTO lz_users (key_hash, name) VALUES ($1, $2) RETURNING id", [hashKey(key), name])
    return json({ key, user: { id: String(rows[0]!.id), name } })
  },
}
