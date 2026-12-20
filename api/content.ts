/*
 * GET /api/content?part=meta          — список текстов и метки версий (всегда свежий)
 * GET /api/content?part=gloss&h=…     — глоссарий форм
 * GET /api/content?part=vocab&h=…     — словарь тренажёра и стартовый прогресс
 * С меткой h, совпадающей с текущей, ответ кэшируется навсегда (у новой версии будет новая метка).
 */
import { db } from "./_lib/db.js"
import { fail, json } from "./_lib/http.js"

const IMMUTABLE = "public, max-age=31536000, immutable"

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "GET") return fail(405, "method")
    const url = new URL(request.url)
    const part = url.searchParams.get("part") ?? "meta"
    const q = db()
    if (part === "meta") {
      const [texts, parts, ver] = await Promise.all([
        q("SELECT meta, hash FROM lz_texts ORDER BY pos"),
        q("SELECT key, hash FROM lz_content"),
        q("SELECT data FROM lz_content WHERE key = 'version'"),
      ])
      const hashes = Object.fromEntries(parts.map(r => [String(r.key), String(r.hash)]))
      const v = (ver[0]?.data ?? {}) as { version?: string; built?: string }
      return json({
        version: v.version ?? "", built: v.built ?? "",
        gloss: hashes.gloss ?? "", vocab: hashes.vocab ?? "",
        texts: texts.map(r => ({ ...(r.meta as object), h: String(r.hash) })),
      }, { cache: "public, max-age=0, s-maxage=10, stale-while-revalidate=60" })
    }
    if (part !== "gloss" && part !== "vocab") return fail(400, "part")
    const rows = await q("SELECT hash, data FROM lz_content WHERE key = $1", [part])
    const r = rows[0]
    if (!r) return fail(404, "not found")
    return json(r.data, { cache: url.searchParams.get("h") === r.hash ? IMMUTABLE : "no-cache" })
  },
}
