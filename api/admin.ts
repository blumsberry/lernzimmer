/*
 * GET /api/admin?what=choices|users — сводка для Claude: выборы в интерактивных историях и кто когда заходил.
 * Работает только по адресу конкретной выкладки (…-anna-d17b.vercel.app = VERCEL_URL), который закрыт
 * защитой Vercel (Vercel Authentication): туда пускают только владельца аккаунта (и Claude через коннектор Vercel).
 * По публичному адресу сайта отвечает 404.
 */
import { db } from "./_lib/db.js"
import { fail, json } from "./_lib/http.js"

function allowed(request: Request): boolean {
  if (process.env.LZ_LOCAL_ADMIN === "1") return true // локальный сервер для проверки
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").toLowerCase()
  const own = (process.env.VERCEL_URL ?? "").toLowerCase()
  return !!own && host === own
}

interface ChoiceRow { user_id: string; name: string; text_id: string; choice_id: string; option: string; updated_at: string }

export default {
  async fetch(request: Request): Promise<Response> {
    if (!allowed(request)) return fail(404, "not found")
    const q = db()
    const what = new URL(request.url).searchParams.get("what") ?? "choices"
    if (what === "owner") {
      // назначить владелицу (может публиковать главы через коннектор): ?what=owner&id=<uuid>
      const id = new URL(request.url).searchParams.get("id") ?? ""
      const rows = await q("UPDATE lz_users SET role = 'owner' WHERE id::text = $1 RETURNING id, name, role", [id])
      return json({ updated: rows })
    }
    if (what === "users") {
      const rows = await q(`SELECT u.id, u.name, u.role, u.created_at, u.seen_at,
          (SELECT json_object_agg(p.key, json_build_object('rev', p.rev, 'at', p.updated_at)) FROM lz_progress p WHERE p.user_id = u.id) AS docs
        FROM lz_users u ORDER BY u.seen_at DESC`)
      return json({ users: rows })
    }
    // выборы + строчка-код как в приложении («Eingeschneit 1 → C · abab»)
    const [rows, texts] = await Promise.all([
      q("SELECT user_id, name, text_id, choice_id, option, updated_at FROM lz_story_choices ORDER BY name, text_id, choice_id"),
      q("SELECT id, data->'series' AS series, data->'num' AS num, data->'choices' AS choices FROM lz_texts WHERE data ? 'choices' ORDER BY pos"),
    ])
    const list = rows as unknown as ChoiceRow[]
    const users = [...new Map(list.map(r => [r.user_id, r.name])).entries()]
    const out = users.map(([uid, name]) => ({
      user: { id: uid, name },
      texts: texts.map(t => {
        const mine = Object.fromEntries(list.filter(r => r.user_id === uid && r.text_id === t.id).map(r => [r.choice_id, r.option]))
        const choices = (t.choices ?? []) as { id: string; final: boolean; opts: { k: string; de: string; ru: string }[] }[]
        const fin = choices.find(c => c.final)
        const small = choices.filter(c => !c.final).map(c => mine[c.id] ?? "?").join("")
        const code = `${t.series} ${t.num} → ${fin && mine[fin.id] ? mine[fin.id]!.toUpperCase() : "?"}${small ? " · " + small : ""}`
        return {
          id: t.id, code,
          chosen: choices.filter(c => mine[c.id]).map(c => ({ id: c.id, final: c.final, k: mine[c.id], de: c.opts.find(o => o.k === mine[c.id])?.de ?? "" })),
          finished: !!(fin && mine[fin.id]),
        }
      }).filter(t => t.chosen.length),
    }))
    return json({ users: out })
  },
}
