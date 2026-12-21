/*
 * Звонок автопилоту Claude: как только Аня делает сюжетный выбор в конце последней главы Eingeschneit,
 * приложение (через /api/sync) один раз запускает её задачу «Eingeschneit: следующая глава по выборам»
 * через API-триггер (https://code.claude.com/docs/en/routines#add-an-api-trigger).
 * Это дополнение к ежечасной проверке, а не замена: если звонок не прошёл, глава всё равно выйдет по расписанию.
 *
 * Куда звонить — задаётся в приложении (⚙️ → Автопилот, таблица lz_settings: fire_url, fire_token),
 * запасной вариант — переменные Vercel LZ_FIRE_URL / LZ_FIRE_TOKEN. Без адреса или токена звонков нет.
 * Сейчас адрес — задача-звонок «Lernzimmer Trigger» (claude.ai/code/routines), она запускает задачу проекта
 * «Eingeschneit: следующая глава по выборам»: у задач проекта API-триггера нет.
 */
import type { Query } from "./db.js"
import { storyCode, type Chosen, type StoryChoice } from "./choices.js"

const SERIES = "Eingeschneit"
const RETRY_MIN = 15 // если звонок не прошёл — повторить не раньше чем через столько минут

/** Разрешённый адрес: только API-триггеры задач Claude (токен никуда больше не уйдёт). */
export const FIRE_URL_RE = /^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/trig_[A-Za-z0-9]{10,64}\/fire$/
export const validFireUrl = (u: string): boolean =>
  FIRE_URL_RE.test(u) || (process.env.LZ_LOCAL_ADMIN === "1" && /^http:\/\/localhost:\d+\/[\w/]*$/.test(u)) // локальные тесты
export const FIRE_TOKEN_RE = /^sk-ant-[A-Za-z0-9_-]{20,300}$/

export interface FireConfig { url: string | null; token: string | null; from: { url: "app" | "env" | null; token: "app" | "env" | null } }

/** Настройки звонка: сначала из приложения (lz_settings), потом из переменных Vercel. */
export async function fireConfig(q: Query): Promise<FireConfig> {
  const rows = await q("SELECT key, value FROM lz_settings WHERE key IN ('fire_url', 'fire_token')")
  const app = Object.fromEntries(rows.map(r => [String(r.key), String(r.value)]))
  const envUrl = process.env.LZ_FIRE_URL || null, envToken = process.env.LZ_FIRE_TOKEN || null
  return {
    url: app.fire_url ?? envUrl,
    token: app.fire_token ?? envToken,
    from: { url: app.fire_url ? "app" : envUrl ? "env" : null, token: app.fire_token ? "app" : envToken ? "env" : null },
  }
}

export interface FireResult { fired: boolean; key?: string; status?: number; error?: string }

/** Вызывается после записи документа 'read'. Звонит один раз на каждый новый сюжетный выбор. */
export async function notifyStoryChoice(q: Query, userId: string, read: unknown,
  fire: (url: string, token: string, text: string) => Promise<number> = fireRoutine): Promise<FireResult> {
  const ch = (read as { ch?: Record<string, Chosen> } | null)?.ch
  if (!ch || !Object.keys(ch).length) return { fired: false }
  const { url, token } = await fireConfig(q)
  if (!token || !url) return { fired: false }
  // выборы для автопилота — только Анины (владелец приложения, как в коннекторе)
  if ((await q("SELECT role FROM lz_users WHERE id = $1", [userId]))[0]?.role !== "owner") return { fired: false }
  const t = (await q(`SELECT id, data->'series' AS series, data->'num' AS num, data->'choices' AS choices FROM lz_texts
                      WHERE data->>'series' = $1 AND data ? 'choices' ORDER BY (data->>'num')::int DESC LIMIT 1`, [SERIES]))[0]
  if (!t) return { fired: false }
  const mine = ch[String(t.id)] ?? {}
  const choices = (t.choices ?? []) as StoryChoice[]
  const { code, finished } = storyCode(t.series, t.num, choices, mine)
  if (!finished) return { fired: false }
  const fin = choices.find(c => c.final)!
  const key = `${t.id}:${mine[fin.id]}`
  // один звонок на выбор; неудачный — повторяется не чаще раза в RETRY_MIN минут
  const claimed = await q(`INSERT INTO lz_notify (key, user_id, code) VALUES ($1, $2, $3)
      ON CONFLICT (key) DO UPDATE SET tries = lz_notify.tries + 1, at = now(), code = EXCLUDED.code
        WHERE lz_notify.ok IS NOT TRUE AND lz_notify.at < now() - make_interval(mins => $4)
      RETURNING key`, [key, userId, code, RETRY_MIN])
  if (!claimed[0]) return { fired: false, key }
  const text = `Аня сделала сюжетный выбор в приложении: ${code}. Проверь выборы и, если всё сходится, напиши и опубликуй следующую главу по обычным шагам.`
  let status = 0, error: string | undefined
  try { status = await fire(url, token, text) } catch (e) { error = String(e) }
  const ok = status >= 200 && status < 300
  await q("UPDATE lz_notify SET ok = $2, status = $3 WHERE key = $1", [key, ok, status || null])
  return { fired: ok, key, status, error }
}

export async function fireRoutine(url: string, token: string, text: string): Promise<number> {
  const r = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "anthropic-beta": "experimental-cc-routine-2026-04-01",
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(8000),
  })
  return r.status
}
