/*
 * Форматы контента Lernzimmer (общие для сборки из git, API и коннектора Claude). Только чистые функции над строками.
 *   Текст главы:  '@ Серия | Название', '# Сцена', строка DE, '= RU', '+ фраза = перевод';
 *                 выборы: '?? вопрос' (мелкий) / '?! вопрос' (сюжетный), '?= перевод вопроса',
 *                 '-> a | Вариант DE | Вариант RU', ':: a' (начало ветки), '::' (конец веток)
 *   Упражнения:   '## Заголовок', 'вопрос || ответ [@@ поиск в тексте]', '? инструкция', '! тема', '[Kasten] …',
 *                 '## W. Список слов' + '- слово — перевод'
 *   Глоссарий:    'ЛЕММА[: формы через запятую] = перевод' (строки с # — комментарии); первая запись формы побеждает
 * Разбор повторяет старый src/build/build.py один в один (проверено сверкой).
 */
import type { Choice, Exercise, Gloss, Para, Scene, Sentence, Text, TextMeta, WordList } from "../../web/src/types/content.js"

export class ContentError extends Error {}
const fail = (name: string, line: number, msg: string): never => {
  throw new ContentError(`${name}:${line}: ${msg}`)
}

/* Python-совместимые str.strip() и разбиение на строки. */
const WS = "[ \\t\\n\\r\\v\\f\\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]"
const RE_LSTRIP = new RegExp(`^${WS}+`)
const RE_RSTRIP = new RegExp(`${WS}+$`)
export const strip = (s: string): string => s.replace(RE_LSTRIP, "").replace(RE_RSTRIP, "")
export function toLines(src: string): string[] {
  const parts = src.replace(/\r\n?/g, "\n").split("\n")
  if (parts.length && parts[parts.length - 1] === "") parts.pop()
  return parts
}
/** str.split(sep, 1) */
const splitOnce = (s: string, sep: string): string[] => {
  const i = s.indexOf(sep)
  return i < 0 ? [s] : [s.slice(0, i), s.slice(i + sep.length)]
}

export type ParsedText = Omit<Text, "id" | "num">

/* ---------------- текст главы ---------------- */
export function parseTextSrc(src: string, name = "text"): ParsedText {
  const t: ParsedText & { choices: Choice[] } = { title: "", series: "", scenes: [], sents: [], choices: [] }
  let scene: Scene | null = null
  let para: number[] | null = null
  let dest: Para[] | null = null
  let ch: Choice | null = null
  toLines(src).forEach((line, n) => {
    const ln = n + 1
    const lastSent = (): Sentence => t.sents[t.sents.length - 1] ?? fail(name, ln, "перевод без предложения")
    if (line.startsWith("@ ")) {
      const p = splitOnce(line.slice(2), "|").map(strip)
      if (p.length < 2) fail(name, ln, 'нужно "@ Серия | Название"')
      t.series = p[0]!; t.title = p[1]!
    } else if (line.startsWith("# ")) {
      scene = { h: strip(line.slice(2)), paras: [] }
      t.scenes.push(scene); para = null; dest = scene.paras; ch = null
    } else if (!strip(line)) {
      para = null
    } else if (line.startsWith("?? ") || line.startsWith("?! ")) {
      if (!scene) fail(name, ln, "выбор до первой сцены")
      ch = { id: "c" + (t.choices.length + 1), q: strip(line.slice(3)), final: line.startsWith("?!"), opts: [] } as unknown as Choice
      t.choices.push(ch)
      scene!.paras.push({ c: t.choices.length - 1 }); para = null; dest = scene!.paras
    } else if (line.startsWith("?= ")) {
      if (!ch) fail(name, ln, "?= без вопроса")
      ch!.qru = strip(line.slice(3))
    } else if (line.startsWith("-> ")) {
      if (!ch) fail(name, ln, "-> без вопроса")
      const p = line.slice(3).split("|").map(strip)
      if (p.length !== 3) fail(name, ln, 'нужно "-> k | DE | RU"')
      ch!.opts.push({ k: p[0]!, de: p[1]!, ru: p[2]!, paras: [] })
    } else if (strip(line) === "::") {
      if (!scene) fail(name, ln, ":: вне сцены")
      dest = scene!.paras; para = null; ch = null
    } else if (line.startsWith(":: ")) {
      const k = strip(line.slice(3))
      const o = ch?.opts.find(x => x.k === k)
      if (!o) fail(name, ln, `неизвестная ветка ${k}`)
      dest = o!.paras; para = null
    } else if (line.startsWith("= ")) {
      lastSent().ru = strip(line.slice(2))
    } else if (line.startsWith("+ ")) {
      const p = splitOnce(line.slice(2), " = ")
      if (p.length < 2) fail(name, ln, 'нужно "+ фраза = перевод"')
      const s = lastSent()
      ;(s.ph ??= []).push([strip(p[0]!), strip(p[1]!)])
    } else {
      if (!dest) fail(name, ln, "предложение до первой сцены")
      if (para === null) { para = []; dest!.push(para) }
      para.push(t.sents.length)
      t.sents.push({ de: strip(line) } as Sentence)
    }
  })
  t.sents.forEach((s: { de: string; ru?: string }, i) => { if (s.ru === undefined) fail(name, 0, `нет перевода у предложения ${i}: ${s.de.slice(0, 60)}`) })
  for (const c of t.choices) {
    if (c.opts.length < 2 || !("qru" in c)) fail(name, 0, `выбор ${c.id} неполный (нужны ?= и хотя бы два ->)`)
  }
  if (!t.choices.length) delete (t as Partial<Text>).choices
  return t
}

/* ---------------- упражнения ---------------- */
export function parseExSrc(src: string, name = "ex"): [Exercise[], WordList[]] {
  const exs: Exercise[] = []; const words: WordList[] = []
  let cur: (Exercise & WordList) | null = null
  const need = (ln: number) => cur ?? fail(name, ln, "строка до первого заголовка ##")
  toLines(src).forEach((line, n) => {
    const ln = n + 1
    if (!strip(line)) return
    if (line.startsWith("## W. ")) { cur = { t: strip(line.slice(6)), items: [] } as never; words.push(cur!); return }
    if (line.startsWith("## ")) { cur = { t: strip(line.slice(3)), items: [] } as never; exs.push(cur!); return }
    if (line.startsWith("? ")) { need(ln).note = strip(line.slice(2)); return }
    if (line.startsWith("! ")) { (need(ln).topics ??= []).push(strip(line.slice(2))); return }
    if (line.startsWith("[Kasten] ")) { need(ln).box = strip(line.slice(9)); return }
    if (line.startsWith("- ")) {
      const p = splitOnce(line.slice(2), " — ")
      if (p.length < 2) fail(name, ln, 'нужно "- слово — перевод"')
      ;(need(ln).items as unknown[]).push([strip(p[0]!), strip(p[1]!)]); return
    }
    const qa = splitOnce(line, " || ")
    if (qa.length < 2) fail(name, ln, 'нужно "вопрос || ответ"')
    let [q, a] = qa as [string, string]
    let find: string | undefined
    if (a.includes(" @@ ")) [a, find] = splitOnce(a, " @@ ") as [string, string]
    const m = /^(\d+\.|[a-z]\))\s*(.*)$/.exec(q)
    let num = ""
    if (m) { num = m[1]!; q = m[2]! }
    const it: Exercise["items"][number] = { n: num, q: strip(q), a: strip(a) }
    if (find) it.f = strip(find)
    ;(need(ln).items as unknown[]).push(it)
  })
  return [exs, words]
}

/* ---------------- глоссарий ---------------- */
const ART = /^(der|die|das|sich)\s+/
const WORD = /^[A-Za-zÄÖÜäöüßéèàçıİ-]+$/
export interface SrcFile { name: string; text: string }

export function parseGloss(files: SrcFile[], warn: (s: string) => void = () => {}): Gloss {
  const e: string[][] = []; const f: Record<string, number> = Object.create(null)
  for (const file of files) for (const line of toLines(file.text)) {
    if (!strip(line) || line.startsWith("#")) continue
    if (!line.includes(" = ")) { warn(`BAD ${file.name}: ${line}`); continue }
    const [left, ru] = splitOnce(line, " = ") as [string, string]
    let head = left; let forms: string[] = []
    if (left.includes(": ")) {
      const p = splitOnce(left, ": ") as [string, string]
      head = p[0]; forms = p[1].split(",").map(strip).filter(Boolean)
    }
    let base = strip(head.replace(ART, ""))
    base = base.replace(/\s*\(.*\)$/, "")
    if (WORD.test(base) && !forms.includes(base)) forms.push(base)
    const idx = e.length; e.push([strip(head), strip(ru)])
    for (const w of forms) if (!(w in f)) f[w] = idx
  }
  return { e: e as Gloss["e"], f: { ...f } }
}

/** Ошибки в строках глоссария (без « = »). */
export function glossProblems(text: string): string[] {
  return toLines(text).filter(l => strip(l) && !l.startsWith("#") && !l.includes(" = "))
}

/* ---------------- проверка покрытия глоссарием (как check.py) ---------------- */
export const TOKEN_RE = /[A-Za-zÄÖÜäöüßéèàçıİ]+(?:-[A-Za-zÄÖÜäöüßéèàçıİ]+)*/g

function lookup(f: Record<string, number>, w: string): boolean {
  if (w in f || w.toLowerCase() in f || w.charAt(0).toUpperCase() + w.slice(1) in f) return true
  for (const suf of ["en", "em", "er", "es", "e", "n", "s"]) {
    if (w.length > suf.length + 2 && w.endsWith(suf)) {
      const b = w.slice(0, -suf.length)
      if (b in f) return true
      if (/^[A-ZÄÖÜ]/.test(w) && b.toLowerCase() in f && !(b.charAt(0).toUpperCase() + b.slice(1).toLowerCase() in f)) return true
    }
  }
  return false
}

export interface TextCheck {
  sentences: number
  words: number
  choices: number
  /** Словоформы, которых нет в глоссарии */
  missing: string[]
  /** Кириллица в немецких строках, слова фраз «+», которых нет в предложении */
  issues: string[]
}

export function checkText(t: ParsedText, gloss: Gloss): TextCheck {
  const issues: string[] = []
  const ws = new Set<string>()
  let words = 0
  t.sents.forEach((s, i) => {
    if (/[а-яА-ЯёЁ]/.test(s.de)) issues.push(`кириллица в немецком предложении ${i}: ${s.de.slice(0, 60)}`)
    const toks = s.de.match(TOKEN_RE) ?? []
    words += toks.length
    toks.forEach(w => ws.add(w))
    const lower = new Set(toks.map(w => w.toLowerCase()))
    for (const [de] of s.ph ?? []) {
      const miss = de.split(/[\s…]+/).filter(Boolean).map(w => w.toLowerCase()).filter(w => !lower.has(w))
      if (miss.length) issues.push(`фраза «${de}» в предложении ${i}: нет слов ${miss.join(", ")}`)
    }
  })
  const lowerOthers = (w: string) => [...ws].some(x => x !== w && x.toLowerCase() === w.toLowerCase())
  const missing = [...ws].filter(w => !lookup(gloss.f, w) && !(/^[A-ZÄÖÜ]/.test(w) && lowerOthers(w) && lookup(gloss.f, w.toLowerCase())))
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
  return { sentences: t.sents.length, words, choices: t.choices?.length ?? 0, missing, issues }
}

/* ---------------- словарь тренажёра ---------------- */
export function parseGrammarAdd(src: string): [string[][], string[][]] {
  const verbs: string[][] = []; const kas: string[][] = []; let mode = ""
  for (const raw of toLines(src)) {
    const line = strip(raw)
    if (!line) continue
    if (line.startsWith("# VERBS")) { mode = "v"; continue }
    if (line.startsWith("# KAS")) { mode = "k"; continue }
    const parts = line.split("|").map(strip)
    if (mode === "v") verbs.push(parts); else if (mode === "k") kas.push(parts)
  }
  return [verbs, kas]
}

/** Краткая карточка главы для списка в приложении. */
export const textMeta = (t: Text): TextMeta => ({
  id: t.id, num: t.num, title: t.title, series: t.series, n: t.sents.length, exN: (t.ex ?? []).length,
  ...(t.noex ? { noex: true } : {}), ...(t.words?.length ? { words: t.words } : {}),
})
