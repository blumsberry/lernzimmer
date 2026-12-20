/* Контент в базе: глоссарий (git + дополнения из коннектора), метка версии, запись глав. */
import { createHash } from "node:crypto"
import type { Query } from "./db.js"
import { parseGloss, textMeta, type SrcFile } from "./format.js"
import type { Gloss, Text } from "../../web/src/types/content.js"

export const hash = (x: unknown): string => createHash("sha1").update(typeof x === "string" ? x : JSON.stringify(x)).digest("hex").slice(0, 12)

async function putContent(q: Query, key: string, h: string, data: unknown): Promise<void> {
  await q(`INSERT INTO lz_content (key, hash, data, updated_at) VALUES ($1, $2, $3::jsonb, now())
           ON CONFLICT (key) DO UPDATE SET hash = EXCLUDED.hash, data = EXCLUDED.data, updated_at = now()`, [key, h, JSON.stringify(data)])
}

/** Глоссарий целиком: файлы из git (по номерам), потом дополнения глав из коннектора (по времени). Первая запись формы побеждает. */
export async function rebuildGloss(q: Query, gitSrc?: SrcFile[]): Promise<{ gloss: Gloss; changed: boolean }> {
  if (gitSrc) await putContent(q, "gloss_src", hash(gitSrc), gitSrc)
  const src = gitSrc ?? ((await q("SELECT data FROM lz_content WHERE key = 'gloss_src'"))[0]?.data as SrcFile[] | undefined) ?? []
  const extra = await q("SELECT text_id, lines FROM lz_gloss_extra ORDER BY updated_at, text_id")
  const gloss = parseGloss([...src, ...extra.map(r => ({ name: `connector:${r.text_id}`, text: String(r.lines) + "\n" }))])
  const h = hash(gloss)
  const cur = (await q("SELECT hash FROM lz_content WHERE key = 'gloss'"))[0]?.hash
  if (cur === h) return { gloss, changed: false }
  await putContent(q, "gloss", h, gloss)
  return { gloss, changed: true }
}

export async function currentGloss(q: Query): Promise<Gloss> {
  const r = (await q("SELECT data FROM lz_content WHERE key = 'gloss'"))[0]
  return (r?.data as Gloss | undefined) ?? { e: [], f: {} }
}

/** Метка версии контента: меняется, только если что-то изменилось. */
export async function bumpVersion(q: Query, label: string): Promise<string> {
  const [texts, parts] = await Promise.all([
    q("SELECT id, hash FROM lz_texts ORDER BY id"),
    q("SELECT key, hash FROM lz_content WHERE key IN ('gloss', 'vocab') ORDER BY key"),
  ])
  const h = hash([texts.map(r => [r.id, r.hash]), parts.map(r => [r.key, r.hash])])
  const cur = (await q("SELECT hash FROM lz_content WHERE key = 'version'"))[0]?.hash
  if (cur !== h) await putContent(q, "version", h, { version: label, built: new Date().toISOString() })
  return h
}

export const versionLabel = (d = new Date()): string => {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Berlin", ...o }).format(d)
  return f({ day: "2-digit", month: "2-digit", year: "numeric" }) + ", " + f({ hour: "2-digit", minute: "2-digit" })
}

export interface TextRow { id: string; pos: number; source: string; rev: number; hash: string }

/** Записать главу (из git или из коннектора). Возвращает новую ревизию. */
export async function writeText(q: Query, t: Text, o: { pos: number; source: "git" | "api"; srcText: string | null; srcEx: string | null; srcGloss?: string | null; by?: string | null }): Promise<number> {
  const h = hash(t)
  const rows = await q(`INSERT INTO lz_texts (id, pos, source, hash, meta, data, src_text, src_ex, rev, updated_at)
      VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, 1, now())
      ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, source = EXCLUDED.source, hash = EXCLUDED.hash, meta = EXCLUDED.meta,
        data = EXCLUDED.data, src_text = EXCLUDED.src_text, src_ex = EXCLUDED.src_ex, rev = lz_texts.rev + 1, updated_at = now()
      RETURNING rev`,
    [t.id, o.pos, o.source, h, JSON.stringify(textMeta(t)), JSON.stringify(t), o.srcText, o.srcEx])
  const rev = Number(rows[0]!.rev)
  if (o.source === "api") {
    await q(`INSERT INTO lz_text_revisions (id, rev, data, src_text, src_ex, src_gloss, created_by) VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7)
             ON CONFLICT DO NOTHING`, [t.id, rev, JSON.stringify(t), o.srcText, o.srcEx, o.srcGloss ?? null, o.by ?? null])
  }
  return rev
}
