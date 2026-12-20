/* GET /api/text?id=tuer01&h=… — глава целиком (текст, выборы, упражнения, списки слов). */
import { db } from "./_lib/db.js"
import { fail, json } from "./_lib/http.js"

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "GET") return fail(405, "method")
    const url = new URL(request.url)
    const id = url.searchParams.get("id") ?? ""
    if (!/^[a-z0-9_-]{1,40}$/i.test(id)) return fail(400, "id")
    const rows = await db()("SELECT hash, data FROM lz_texts WHERE id = $1", [id])
    const r = rows[0]
    if (!r) return fail(404, "not found")
    return json(r.data, { cache: url.searchParams.get("h") === r.hash ? "public, max-age=31536000, immutable" : "no-cache" })
  },
}
