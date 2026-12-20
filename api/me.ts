/* GET /api/me — кто я; POST /api/me {name} — сменить имя (его видит Claude рядом с выборами). */
import { db } from "./_lib/db.js"
import { fail, json, readJson, userFrom } from "./_lib/http.js"

export default {
  async fetch(request: Request): Promise<Response> {
    const user = await userFrom(request)
    if (!user) return fail(401, "key")
    if (request.method === "GET") return json({ user })
    if (request.method !== "POST") return fail(405, "method")
    const body = await readJson<{ name?: string }>(request, 2000)
    const name = String(body?.name ?? "").trim().slice(0, 60)
    await db()("UPDATE lz_users SET name = $2 WHERE id = $1", [user.id, name])
    return json({ user: { ...user, name } })
  },
}
