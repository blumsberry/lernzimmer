/*
 * /api/autopilot — настройки звонка автопилоту Claude (только для владелицы, Authorization: Bearer <ключ>).
 *   GET  → { url, token: "…abcd" | null, from: {url, token}, calls: [{code, ok, status, tries, at}] }
 *   POST { url?: string, token?: string } — сохранить ("" — убрать и вернуться к переменным Vercel)
 *   POST { test: true } — пробный звонок (запускает задачу-звонок; автопилот проверит выборы и, если выбора нет, выйдет)
 * Токен из приложения хранится только в базе и обратно не отдаётся — видно последние 4 символа.
 */
import { db } from "./_lib/db.js"
import { fail, json, readJson, userFrom } from "./_lib/http.js"
import { FIRE_TOKEN_RE, fireConfig, fireRoutine, validFireUrl } from "./_lib/notify.js"

const hint = (t: string | null) => (t ? "…" + t.slice(-4) : null)

export default {
  async fetch(request: Request): Promise<Response> {
    const user = await userFrom(request)
    if (!user) return fail(401, "key")
    const q = db()
    if ((await q("SELECT role FROM lz_users WHERE id = $1", [user.id]))[0]?.role !== "owner") return fail(403, "owner")

    if (request.method === "POST") {
      const body = await readJson<{ url?: string; token?: string; test?: boolean }>(request, 5000)
      if (!body) return fail(400, "body")
      if (body.test) {
        const { url, token } = await fireConfig(q)
        if (!url || !token) return fail(400, "not_configured")
        let status = 0
        try { status = await fireRoutine(url, token, "Пробный звонок из приложения Lernzimmer (⚙️ → Автопилот): проверь выборы как обычно.") } catch { status = 0 }
        return json({ ok: status >= 200 && status < 300, status })
      }
      const checks = { fire_url: validFireUrl, fire_token: (v: string) => FIRE_TOKEN_RE.test(v) }
      for (const [key, value] of [["fire_url", body.url], ["fire_token", body.token]] as const) {
        if (value === undefined) continue
        const v = String(value).trim()
        if (!v) { await q("DELETE FROM lz_settings WHERE key = $1", [key]); continue }
        if (!checks[key](v)) return fail(400, key === "fire_url" ? "bad_url" : "bad_token")
        await q(`INSERT INTO lz_settings (key, value) VALUES ($1, $2)
                 ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [key, v])
      }
    } else if (request.method !== "GET") return fail(405, "method")

    const cfg = await fireConfig(q)
    const calls = await q("SELECT code, ok, status, tries, at FROM lz_notify ORDER BY at DESC LIMIT 5")
    return json({ url: cfg.url, token: hint(cfg.token), from: cfg.from, calls })
  },
}
