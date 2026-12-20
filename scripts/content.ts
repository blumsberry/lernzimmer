/*
 * Сборка контента Lernzimmer: src/data/* → web/src/content/*.json
 *
 *   node scripts/content.ts            проверить, что все файлы читаются (то же, что --check)
 *   node scripts/content.ts --out DIR  записать JSON в папку (для отладки; приложение берёт контент из API)
 *   node scripts/content.ts --dump F   записать всё в один JSON (для сверки со старой сборкой)
 * В базу контент заливает scripts/db-sync.ts (при сборке на Vercel).
 *
 * Форматы файлов (те же, что у старого src/build/build.py):
 *   Тексты:      '@ Серия | Название', '# Сцена', строка DE, '= RU', '+ фраза = перевод'
 *                выборы: '?? вопрос' (мелкий) или '?! вопрос' (сюжетный), '?= перевод вопроса',
 *                '-> a | Вариант DE | Вариант RU', ':: a' (начало ветки), '::' (конец веток)
 *   Глоссарий:   gloss*.txt — 'ЛЕММА[: формы через запятую] = перевод'
 *   Упражнения:  '## Заголовок', 'вопрос || ответ [@@ поиск в тексте]', '? инструкция', '! тема',
 *                '[Kasten] …', '## W. Список слов' + '- слово — перевод'
 *   Список текстов и порядок — data/texts.json: [{"id","file","ex"?,"num","noex"?}]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type {
  Choice, Exercise, Gloss, Meta, Para, Scene, Sentence, Text, TextMeta, VocabFile, WordList,
} from '../web/src/types/content.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const argVal = (k: string): string | undefined => {
  const i = args.indexOf(k)
  return i >= 0 ? args[i + 1] : undefined
}
const DATA = path.resolve(argVal('--data') ?? path.join(ROOT, 'src', 'data'))
const OUT = argVal('--out') ? path.resolve(argVal('--out')!) : null

class ContentError extends Error {}
const fail = (file: string, line: number, msg: string): never => {
  throw new ContentError(`${path.basename(file)}:${line}: ${msg}`)
}

/* Python-совместимые str.strip() и чтение строк (как open() в текстовом режиме). */
const WS = '[ \\t\\n\\r\\v\\f\\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]'
const RE_LSTRIP = new RegExp(`^${WS}+`)
const RE_RSTRIP = new RegExp(`${WS}+$`)
const strip = (s: string): string => s.replace(RE_LSTRIP, '').replace(RE_RSTRIP, '')
const lines = (file: string): string[] => {
  const parts = fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n').split('\n')
  if (parts.length && parts[parts.length - 1] === '') parts.pop()
  return parts
}
/** str.split(sep, 1) */
const splitOnce = (s: string, sep: string): string[] => {
  const i = s.indexOf(sep)
  return i < 0 ? [s] : [s.slice(0, i), s.slice(i + sep.length)]
}

/* ---------------- тексты ---------------- */
export function parseText(file: string): Omit<Text, 'id' | 'num'> {
  const t: Omit<Text, 'id' | 'num'> & { choices: Choice[] } = { title: '', series: '', scenes: [], sents: [], choices: [] }
  let scene: Scene | null = null
  let para: number[] | null = null
  let dest: Para[] | null = null
  let ch: Choice | null = null
  const L = lines(file)
  L.forEach((line, n) => {
    const ln = n + 1
    const lastSent = (): Sentence => t.sents[t.sents.length - 1] ?? fail(file, ln, 'перевод без предложения')
    if (line.startsWith('@ ')) {
      const p = splitOnce(line.slice(2), '|').map(strip)
      if (p.length < 2) fail(file, ln, 'нужно "@ Серия | Название"')
      t.series = p[0]; t.title = p[1]
    } else if (line.startsWith('# ')) {
      scene = { h: strip(line.slice(2)), paras: [] }
      t.scenes.push(scene); para = null; dest = scene.paras; ch = null
    } else if (!strip(line)) {
      para = null
    } else if (line.startsWith('?? ') || line.startsWith('?! ')) {
      if (!scene) fail(file, ln, 'выбор до первой сцены')
      ch = { id: 'c' + (t.choices.length + 1), q: strip(line.slice(3)), final: line.startsWith('?!'), opts: [] } as unknown as Choice
      t.choices.push(ch)
      scene!.paras.push({ c: t.choices.length - 1 }); para = null; dest = scene!.paras
    } else if (line.startsWith('?= ')) {
      if (!ch) fail(file, ln, '?= без вопроса')
      ch!.qru = strip(line.slice(3))
    } else if (line.startsWith('-> ')) {
      if (!ch) fail(file, ln, '-> без вопроса')
      const p = line.slice(3).split('|').map(strip)
      if (p.length !== 3) fail(file, ln, 'нужно "-> k | DE | RU"')
      ch!.opts.push({ k: p[0], de: p[1], ru: p[2], paras: [] })
    } else if (strip(line) === '::') {
      if (!scene) fail(file, ln, ':: вне сцены')
      dest = scene!.paras; para = null; ch = null
    } else if (line.startsWith(':: ')) {
      const k = strip(line.slice(3))
      const o = ch?.opts.find(x => x.k === k)
      if (!o) fail(file, ln, `неизвестная ветка ${k}`)
      dest = o!.paras; para = null
    } else if (line.startsWith('= ')) {
      lastSent().ru = strip(line.slice(2))
    } else if (line.startsWith('+ ')) {
      const p = splitOnce(line.slice(2), ' = ')
      if (p.length < 2) fail(file, ln, 'нужно "+ фраза = перевод"')
      const s = lastSent()
      ;(s.ph ??= []).push([strip(p[0]), strip(p[1])])
    } else {
      if (!dest) fail(file, ln, 'предложение до первой сцены')
      if (para === null) { para = []; dest!.push(para) }
      para.push(t.sents.length)
      t.sents.push({ de: strip(line) } as Sentence)
    }
  })
  t.sents.forEach((s: { de: string; ru?: string }, i) => { if (s.ru === undefined) fail(file, 0, `нет перевода у предложения ${i}: ${s.de.slice(0, 60)}`) })
  for (const c of t.choices) {
    if (c.opts.length < 2 || !('qru' in c)) fail(file, 0, `выбор ${c.id} неполный (нужны ?= и хотя бы два ->)`)
  }
  if (!t.choices.length) delete (t as Partial<Text>).choices
  return t
}

/* ---------------- упражнения ---------------- */
export function parseEx(file: string): [Exercise[], WordList[]] {
  const exs: Exercise[] = []; const words: WordList[] = []
  let cur: (Exercise & WordList) | null = null
  const need = (ln: number) => cur ?? fail(file, ln, 'строка до первого заголовка ##')
  lines(file).forEach((line, n) => {
    const ln = n + 1
    if (!strip(line)) return
    if (line.startsWith('## W. ')) { cur = { t: strip(line.slice(6)), items: [] } as never; words.push(cur!); return }
    if (line.startsWith('## ')) { cur = { t: strip(line.slice(3)), items: [] } as never; exs.push(cur!); return }
    if (line.startsWith('? ')) { need(ln).note = strip(line.slice(2)); return }
    if (line.startsWith('! ')) { (need(ln).topics ??= []).push(strip(line.slice(2))); return }
    if (line.startsWith('[Kasten] ')) { need(ln).box = strip(line.slice(9)); return }
    if (line.startsWith('- ')) {
      const p = splitOnce(line.slice(2), ' — ')
      if (p.length < 2) fail(file, ln, 'нужно "- слово — перевод"')
      ;(need(ln).items as unknown[]).push([strip(p[0]), strip(p[1])]); return
    }
    const qa = splitOnce(line, ' || ')
    if (qa.length < 2) fail(file, ln, 'нужно "вопрос || ответ"')
    let [q, a] = qa
    let find: string | undefined
    if (a.includes(' @@ ')) [a, find] = splitOnce(a, ' @@ ')
    const m = /^(\d+\.|[a-z]\))\s*(.*)$/.exec(q)
    let num = ''
    if (m) { num = m[1]; q = m[2] }
    const it: Exercise['items'][number] = { n: num, q: strip(q), a: strip(a) }
    if (find) it.f = strip(find)
    ;(need(ln).items as unknown[]).push(it)
  })
  return [exs, words]
}

/* ---------------- глоссарий ---------------- */
const ART = /^(der|die|das|sich)\s+/
const WORD = /^[A-Za-zÄÖÜäöüßéèàçıİ-]+$/
export function parseGloss(files: string[]): Gloss {
  const e: string[][] = []; const f: Record<string, number> = Object.create(null)
  for (const file of files) for (const line of lines(file)) {
    if (!strip(line) || line.startsWith('#')) continue
    if (!line.includes(' = ')) { console.warn('BAD', path.basename(file), line); continue }
    const [left, ru] = splitOnce(line, ' = ')
    let head = left; let forms: string[] = []
    if (left.includes(': ')) {
      [head, forms] = ((p) => [p[0], p[1].split(',').map(strip).filter(Boolean)])(splitOnce(left, ': ')) as [string, string[]]
    }
    let base = strip(head.replace(ART, ''))
    base = base.replace(/\s*\(.*\)$/, '')
    if (WORD.test(base) && !forms.includes(base)) forms.push(base)
    const idx = e.length; e.push([strip(head), strip(ru)])
    for (const w of forms) if (!(w in f)) f[w] = idx
  }
  return { e: e as Gloss['e'], f: { ...f } }
}

/* ---------------- словарь тренажёра ---------------- */
function parseGrammarAdd(file: string): [string[][], string[][]] {
  const verbs: string[][] = []; const kas: string[][] = []; let mode = ''
  for (const raw of lines(file)) {
    const line = strip(raw)
    if (!line) continue
    if (line.startsWith('# VERBS')) { mode = 'v'; continue }
    if (line.startsWith('# KAS')) { mode = 'k'; continue }
    const parts = line.split('|').map(strip)
    if (mode === 'v') verbs.push(parts); else if (mode === 'k') kas.push(parts)
  }
  return [verbs, kas]
}

function buildVocab(): VocabFile {
  const vocab = JSON.parse(fs.readFileSync(path.join(DATA, 'vocab_old.json'), 'utf8'))
  const [addVerbs, addKas] = parseGrammarAdd(path.join(DATA, 'grammar_add.txt'))
  const have = new Set<string>(vocab.verbs.map((v: string[]) => v[0]))
  for (const v of addVerbs) if (!have.has(v[0])) { vocab.verbs.push(v); have.add(v[0]) }
  const haveK = new Set<string>(vocab.kas.map((k: string[]) => k[0]))
  addKas.forEach((k, i) => {
    const id = 'k2' + String(i).padStart(3, '0')
    if (!haveK.has(id)) vocab.kas.push([id, k[0], k[1], k[2], k[3]])
  })
  const old = JSON.parse(fs.readFileSync(path.join(DATA, 'old_progress.json'), 'utf8'))
  vocab.seed = { prog: old.prog, drills: old.other?.drills ?? {}, set: old.other?.settings ?? {} }
  return vocab
}

/* ---------------- сборка ---------------- */
interface Spec { id: string; file: string; ex?: string; num: number; noex?: boolean }

export function buildAll() {
  const specs: Spec[] = JSON.parse(fs.readFileSync(path.join(DATA, 'texts.json'), 'utf8'))
  const ids = new Set<string>()
  const texts: Text[] = specs.map(spec => {
    if (ids.has(spec.id)) throw new ContentError(`texts.json: id ${spec.id} повторяется`)
    ids.add(spec.id)
    const t = parseText(path.join(DATA, spec.file)) as Text
    t.id = spec.id; t.num = spec.num
    if (spec.noex) t.noex = true
    if (spec.ex) [t.ex, t.words] = parseEx(path.join(DATA, spec.ex))
    return t
  })
  const glossFiles = fs.readdirSync(DATA).filter(n => /^gloss\d+\.txt$/.test(n)).sort().map(n => path.join(DATA, n))
  const gloss = parseGloss(glossFiles)
  const vocab = buildVocab()
  const now = new Date()
  const berlin = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Berlin', ...o }).format(now)
  const meta: Meta = {
    version: berlin({ day: '2-digit', month: '2-digit', year: 'numeric' }) + ', ' + berlin({ hour: '2-digit', minute: '2-digit' }),
    built: now.toISOString(),
    texts: texts.map((t): TextMeta => ({
      id: t.id, num: t.num, title: t.title, series: t.series, n: t.sents.length, exN: (t.ex ?? []).length,
      ...(t.noex ? { noex: true } : {}), ...(t.words?.length ? { words: t.words } : {}),
    })),
  }
  return { texts, gloss, vocab, meta }
}

function main() {
  const { texts, gloss, vocab, meta } = buildAll()
  const sents = texts.reduce((s, t) => s + t.sents.length, 0)
  const dump = argVal('--dump')
  if (dump) {
    const { seed, ...v } = vocab
    fs.writeFileSync(dump, JSON.stringify({ texts, gloss, vocab: v, seed }))
  }
  if (OUT) {
    fs.rmSync(OUT, { recursive: true, force: true })
    fs.mkdirSync(path.join(OUT, 'texts'), { recursive: true })
    const w = (name: string, data: unknown) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(data))
    w('meta.json', meta); w('gloss.json', gloss); w('vocab.json', vocab)
    for (const t of texts) w(`texts/${t.id}.json`, t)
  }
  console.log(`content OK: ${texts.length} texts, ${sents} sentences, gloss ${gloss.e.length}, cards ${vocab.cards.length}, verbs ${vocab.verbs.length}, kas ${vocab.kas.length}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main() } catch (err) {
    if (err instanceof ContentError) { console.error('ОШИБКА В КОНТЕНТЕ:', err.message); process.exit(1) }
    throw err
  }
}
