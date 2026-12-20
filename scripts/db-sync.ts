/*
 * Схема базы и заливка контента из src/data в Neon. Запускается при сборке на Vercel (npm run build).
 *   node scripts/db-sync.ts            — если есть DATABASE_URL и это production-сборка: схема + контент
 * Источник правды для контента — git (src/data); база — его копия, которую отдаёт API.
 * Меняются только изменившиеся главы (по хэшу), удалённые из texts.json — удаляются.
 */
import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { db, type Query } from "../api/_lib/db.ts"
import { buildAll } from "./content.ts"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const hash = (x: unknown) => createHash("sha1").update(JSON.stringify(x)).digest("hex").slice(0, 12)

export async function migrate(q: Query): Promise<void> {
  const sql = fs.readFileSync(path.join(ROOT, "db", "schema.sql"), "utf8")
  for (const stmt of sql.split(/^-- ;\s*$/m)) {
    if (stmt.replace(/--.*$/gm, "").trim()) await q(stmt)
  }
}

export async function syncContent(q: Query, log: (s: string) => void = console.log): Promise<{ changed: number }> {
  const { texts, gloss, vocab, meta } = buildAll()
  // стартовый прогресс из старого тренажёра больше не раздаётся новым людям: он уже в прогрессе Ани
  const { seed: _seed, ...vocabData } = vocab
  const have = new Map((await q("SELECT id, hash, pos FROM lz_texts WHERE source = 'git'")).map(r => [String(r.id), r]))
  let changed = 0
  const textHashes: string[] = []
  for (let pos = 0; pos < texts.length; pos++) {
    const t = texts[pos]!, m = meta.texts[pos]!, h = hash(t)
    textHashes.push(h)
    const cur = have.get(t.id)
    if (cur && cur.hash === h && Number(cur.pos) === pos) continue
    await q(`INSERT INTO lz_texts (id, pos, hash, meta, data, updated_at) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, now())
             ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, hash = EXCLUDED.hash, meta = EXCLUDED.meta, data = EXCLUDED.data, updated_at = now()`,
      [t.id, pos, h, JSON.stringify(m), JSON.stringify(t)])
    changed++
  }
  const ids = texts.map(t => t.id)
  const gone = [...have.keys()].filter(id => !ids.includes(id))
  if (gone.length) { await q("DELETE FROM lz_texts WHERE id = ANY($1::text[])", [gone]); changed += gone.length }

  const parts: [string, unknown][] = [["gloss", gloss], ["vocab", vocabData]]
  const partHashes: string[] = []
  const cur = new Map((await q("SELECT key, hash FROM lz_content")).map(r => [String(r.key), String(r.hash)]))
  for (const [key, data] of parts) {
    const h = hash(data)
    partHashes.push(h)
    if (cur.get(key) === h) continue
    await q(`INSERT INTO lz_content (key, hash, data, updated_at) VALUES ($1, $2, $3::jsonb, now())
             ON CONFLICT (key) DO UPDATE SET hash = EXCLUDED.hash, data = EXCLUDED.data, updated_at = now()`, [key, h, JSON.stringify(data)])
    changed++
  }
  const all = hash([textHashes, ids, partHashes])
  if (cur.get("version") !== all) {
    await q(`INSERT INTO lz_content (key, hash, data, updated_at) VALUES ('version', $1, $2::jsonb, now())
             ON CONFLICT (key) DO UPDATE SET hash = EXCLUDED.hash, data = EXCLUDED.data, updated_at = now()`,
      [all, JSON.stringify({ version: meta.version, built: meta.built })])
  }
  log(`db-sync: ${texts.length} texts, changed ${changed}${gone.length ? `, removed ${gone.join(", ")}` : ""}, version ${cur.get("version") === all ? "unchanged" : all}`)
  return { changed }
}

async function main() {
  const env = process.env.VERCEL_ENV
  if (!process.env.DATABASE_URL) {
    console.log("db-sync: DATABASE_URL не задан — база не обновляется (только проверка контента)")
    buildAll()
    return
  }
  if (env && env !== "production") {
    console.log(`db-sync: сборка ${env} — базу не трогаю (только проверка контента)`)
    buildAll()
    return
  }
  const q = db()
  await migrate(q)
  await syncContent(q)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(err => { console.error("db-sync failed:", err instanceof Error ? err.message : err); process.exit(1) })
}
