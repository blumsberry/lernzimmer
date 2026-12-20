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
        // серии — в порядке первой главы серии, главы внутри серии — по номеру
        q(`SELECT meta, hash FROM lz_texts t
           ORDER BY (SELECT min(s.pos) FROM lz_texts s WHERE s.meta->>'series' = t.meta->>'series'), (t.meta->>'num')::int, t.id`),
        q("SELECT key, hash FROM lz_content"),
        q("SELECT data FROM lz_content WHERE key = 'version'"),
      ])
      const hashes = Object.fromEntries(parts.map(r => [String(r.key), String(r.hash)]))
      const v = (ver[0]?.data ?? {}) as { version?: string; built?: string }
      return json({
        version: v.version ?? "", built: v.built ?? "",
        gloss: hashes.gloss ?? "", vocab: hashes.vocab ?? "",
        texts: texts.map(r => ({ ...(r.meta as object), h: String(r.hash) })),
      }, { cache: "no-cache", headers: { "Vercel-CDN-Cache-Control": "max-age=5" } })
    }
    if (part !== "gloss" && part !== "vocab") return fail(400, "part")
    const rows = await q("SELECT hash, data FROM lz_content WHERE key = $1", [part])
    const r = rows[0]
    if (!r) return fail(404, "not found")
    return json(r.data, { cache: url.searchParams.get("h") === r.hash ? IMMUTABLE : "no-cache" })
  },
}
