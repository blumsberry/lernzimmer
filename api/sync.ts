/*
 * POST /api/sync — синхронизация прогресса (Authorization: Bearer <ключ>).
 *   запрос:  { revs: {ключ: версия, известная устройству}, push: [{key, base, data}] }
 *   ответ:   { user, applied: {ключ: новая версия}, conflicts: [{key, rev, data, at}], docs: [{key, rev, data, at}] }
 * Запись проходит, только если base совпадает с версией в базе; иначе — конфликт, устройство сливает
 * свои и облачные данные и отправляет ещё раз. В docs — всё, что новее известного устройству.
 */
import { db } from "./_lib/db.js"
import { fail, json, readJson, userFrom } from "./_lib/http.js"
import { notifyStoryChoice } from "./_lib/notify.js"

export const SYNC_KEYS = ["read", "vprog", "vset", "drills", "words"] as const

interface PushItem { key: string; base: number; data: unknown }
interface Body { revs?: Record<string, number>; push?: PushItem[] }
interface Doc { key: string; rev: number; data: unknown; at: string }

const doc = (r: Record<string, unknown>): Doc => ({
  key: String(r.key), rev: Number(r.rev), data: r.data, at: new Date(r.updated_at as string).toISOString(),
})

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return fail(405, "method")
    const user = await userFrom(request)
    if (!user) return fail(401, "key")
    const body = await readJson<Body>(request, 4_000_000)
    if (!body) return fail(400, "body")
    const q = db()
    const applied: Record<string, number> = {}
    const conflicts: Doc[] = []
    for (const p of body.push ?? []) {
      if (!(SYNC_KEYS as readonly string[]).includes(p.key) || p.data === undefined || typeof p.base !== "number") continue
      const data = JSON.stringify(p.data)
      let rows = p.base > 0
        ? await q("UPDATE lz_progress SET data = $3::jsonb, rev = rev + 1, updated_at = now() WHERE user_id = $1 AND key = $2 AND rev = $4 RETURNING rev",
          [user.id, p.key, data, p.base])
        : await q("INSERT INTO lz_progress (user_id, key, data) VALUES ($1, $2, $3::jsonb) ON CONFLICT DO NOTHING RETURNING rev",
          [user.id, p.key, data])
      if (rows[0]) { applied[p.key] = Number(rows[0].rev); continue }
      rows = await q("SELECT key, rev, data, updated_at FROM lz_progress WHERE user_id = $1 AND key = $2", [user.id, p.key])
      if (rows[0]) conflicts.push(doc(rows[0]))
      else {
        // документа нет (версия base устарела после сброса) — просто записываем
        const ins = await q("INSERT INTO lz_progress (user_id, key, data) VALUES ($1, $2, $3::jsonb) ON CONFLICT DO NOTHING RETURNING rev", [user.id, p.key, data])
        if (ins[0]) applied[p.key] = Number(ins[0].rev)
      }
    }
    // новый сюжетный выбор в Eingeschneit → один звонок автопилоту Claude (если настроен LZ_FIRE_TOKEN)
    const read = applied.read ? body.push?.find(p => p.key === "read") : undefined
    if (read) {
      try { await notifyStoryChoice(q, user.id, read.data) } catch (e) { console.error("notify", e) }
    }
    const revs = body.revs ?? {}
    const skip = new Set([...Object.keys(applied), ...conflicts.map(c => c.key)])
    const all = await q("SELECT key, rev, data, updated_at FROM lz_progress WHERE user_id = $1", [user.id])
    const docs = all.map(doc).filter(d => !skip.has(d.key) && d.rev > (revs[d.key] ?? 0))
    return json({ user, applied, conflicts, docs })
  },
}
