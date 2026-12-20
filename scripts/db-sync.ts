/*
 * Схема базы и заливка контента из git (src/data) в Neon. Запускается при сборке на Vercel (npm run build, через tsx).
 *   - схема: db/schema.sql (идемпотентно);
 *   - главы из texts.json: меняются только изменившиеся (по хэшу), удалённые из texts.json — удаляются;
 *     главы, опубликованные через коннектор Claude (source = 'api'), не трогаются, пока в git не появится глава с тем же id;
 *   - глоссарий = файлы gloss*.txt + дополнения глав из коннектора; словарь тренажёра; метка версии.
 * Без DATABASE_URL или в preview-сборке — только проверка контента.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { db, type Query } from "../api/_lib/db.ts"
import { bumpVersion, hash, rebuildGloss, versionLabel, writeText } from "../api/_lib/store.ts"
import { buildAll } from "./content.ts"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

export async function migrate(q: Query): Promise<void> {
  const sql = fs.readFileSync(path.join(ROOT, "db", "schema.sql"), "utf8")
  for (const stmt of sql.split(/^-- ;\s*$/m)) {
    if (stmt.replace(/--.*$/gm, "").trim()) await q(stmt)
  }
}

export async function syncContent(q: Query, log: (s: string) => void = console.log): Promise<{ changed: number }> {
  const { items, glossSrc, vocab } = buildAll()
  // стартовый прогресс из старого тренажёра новым людям не раздаётся: он уже в прогрессе Ани
  const { seed: _seed, ...vocabData } = vocab
  const have = new Map((await q("SELECT id, hash, pos, source, src_text FROM lz_texts")).map(r => [String(r.id), r]))
  let changed = 0
  for (let pos = 0; pos < items.length; pos++) {
    const { text: t, src, srcEx } = items[pos]!
    const cur = have.get(t.id)
    if (cur && cur.source === "git" && cur.hash === hash(t) && Number(cur.pos) === pos && cur.src_text === src) continue
    await writeText(q, t, { pos, source: "git", srcText: src, srcEx })
    changed++
  }
  const ids = new Set(items.map(x => x.text.id))
  const gone = [...have.entries()].filter(([id, r]) => r.source === "git" && !ids.has(id)).map(([id]) => id)
  if (gone.length) { await q("DELETE FROM lz_texts WHERE id = ANY($1::text[])", [gone]); changed += gone.length }

  const g = await rebuildGloss(q, glossSrc)
  if (g.changed) changed++
  const vh = hash(vocabData)
  const curV = (await q("SELECT hash FROM lz_content WHERE key = 'vocab'"))[0]?.hash
  if (curV !== vh) {
    await q(`INSERT INTO lz_content (key, hash, data, updated_at) VALUES ('vocab', $1, $2::jsonb, now())
             ON CONFLICT (key) DO UPDATE SET hash = EXCLUDED.hash, data = EXCLUDED.data, updated_at = now()`, [vh, JSON.stringify(vocabData)])
    changed++
  }
  const version = await bumpVersion(q, versionLabel())
  log(`db-sync: ${items.length} texts from git, changed ${changed}${gone.length ? `, removed ${gone.join(", ")}` : ""}, version ${version}`)
  return { changed }
}

async function main() {
  const env = process.env.VERCEL_ENV
  if (!process.env.DATABASE_URL || (env && env !== "production")) {
    console.log(process.env.DATABASE_URL ? `db-sync: сборка ${env} — базу не трогаю (только проверка контента)` : "db-sync: DATABASE_URL не задан — база не обновляется (только проверка контента)")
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
