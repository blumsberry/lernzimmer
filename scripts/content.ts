/*
 * Контент Lernzimmer из git (src/data). Разбор — в api/_lib/format.ts (тот же код использует API).
 *
 *   node scripts/content.ts                 проверить, что все файлы читаются
 *   node scripts/content.ts --data DIR      проверить другую папку (так делает deploy.py)
 *   node scripts/content.ts --out DIR       записать JSON в папку (для отладки)
 *   node scripts/content.ts --dump F        записать всё в один JSON (для сверки со старой сборкой)
 * В базу контент заливает scripts/db-sync.ts (при сборке на Vercel).
 * Список текстов и порядок — data/texts.json: [{"id","file","ex"?,"num","noex"?}]
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { ContentError, parseExSrc, parseGloss, parseGrammarAdd, parseTextSrc, textMeta, type SrcFile } from "../api/_lib/format.ts"
import type { Meta, Text, VocabFile } from "../web/src/types/content.ts"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const args = process.argv.slice(2)
const argVal = (k: string): string | undefined => {
  const i = args.indexOf(k)
  return i >= 0 ? args[i + 1] : undefined
}
const DATA = path.resolve(argVal("--data") ?? path.join(ROOT, "src", "data"))
const OUT = argVal("--out") ? path.resolve(argVal("--out")!) : null

const read = (name: string) => fs.readFileSync(path.join(DATA, name), "utf8")

interface Spec { id: string; file: string; ex?: string; num: number; noex?: boolean }

/** Глава из git вместе с исходниками (их показывает коннектор Claude). */
export interface GitText { text: Text; src: string; srcEx: string | null }

export function buildAll() {
  const specs: Spec[] = JSON.parse(read("texts.json"))
  const ids = new Set<string>()
  const items: GitText[] = specs.map(spec => {
    if (ids.has(spec.id)) throw new ContentError(`texts.json: id ${spec.id} повторяется`)
    ids.add(spec.id)
    const src = read(spec.file)
    const t = parseTextSrc(src, spec.file) as Text
    t.id = spec.id; t.num = spec.num
    if (spec.noex) t.noex = true
    let srcEx: string | null = null
    if (spec.ex) {
      srcEx = read(spec.ex)
      ;[t.ex, t.words] = parseExSrc(srcEx, spec.ex)
    }
    return { text: t, src, srcEx }
  })
  const texts = items.map(x => x.text)
  const glossSrc: SrcFile[] = fs.readdirSync(DATA).filter(n => /^gloss\d+\.txt$/.test(n)).sort().map(n => ({ name: n, text: read(n) + "\n" }))
  const gloss = parseGloss(glossSrc, s => console.warn(s))
  const vocab = buildVocab()
  const now = new Date()
  const berlin = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Berlin", ...o }).format(now)
  const meta: Meta = {
    version: berlin({ day: "2-digit", month: "2-digit", year: "numeric" }) + ", " + berlin({ hour: "2-digit", minute: "2-digit" }),
    built: now.toISOString(),
    texts: texts.map(textMeta),
  }
  return { items, texts, gloss, glossSrc, vocab, meta }
}

function buildVocab(): VocabFile {
  const vocab = JSON.parse(read("vocab_old.json"))
  const [addVerbs, addKas] = parseGrammarAdd(read("grammar_add.txt"))
  const have = new Set<string>(vocab.verbs.map((v: string[]) => v[0]))
  for (const v of addVerbs) if (!have.has(v[0]!)) { vocab.verbs.push(v); have.add(v[0]!) }
  const haveK = new Set<string>(vocab.kas.map((k: string[]) => k[0]))
  addKas.forEach((k, i) => {
    const id = "k2" + String(i).padStart(3, "0")
    if (!haveK.has(id)) vocab.kas.push([id, k[0], k[1], k[2], k[3]])
  })
  const old = JSON.parse(read("old_progress.json"))
  vocab.seed = { prog: old.prog, drills: old.other?.drills ?? {}, set: old.other?.settings ?? {} }
  return vocab
}

function main() {
  const { texts, gloss, vocab, meta } = buildAll()
  const sents = texts.reduce((s, t) => s + t.sents.length, 0)
  const dump = argVal("--dump")
  if (dump) {
    const { seed, ...v } = vocab
    fs.writeFileSync(dump, JSON.stringify({ texts, gloss, vocab: v, seed }))
  }
  if (OUT) {
    fs.rmSync(OUT, { recursive: true, force: true })
    fs.mkdirSync(path.join(OUT, "texts"), { recursive: true })
    const w = (name: string, data: unknown) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(data))
    w("meta.json", meta); w("gloss.json", gloss); w("vocab.json", vocab)
    for (const t of texts) w(`texts/${t.id}.json`, t)
  }
  console.log(`content OK: ${texts.length} texts, ${sents} sentences, gloss ${gloss.e.length}, cards ${vocab.cards.length}, verbs ${vocab.verbs.length}, kas ${vocab.kas.length}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main() } catch (err) {
    if (err instanceof ContentError) { console.error("ОШИБКА В КОНТЕНТЕ:", err.message); process.exit(1) }
    throw err
  }
}
