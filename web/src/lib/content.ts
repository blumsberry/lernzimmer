/*
 * Контент приложения приходит из API (база Neon), а не лежит в файлах сайта.
 *  - список текстов (meta) — всегда свежий, без сети берётся из кэша service worker;
 *  - глоссарий, словарь тренажёра и главы — по меткам версий (h), кэшируются навсегда;
 *  - после запуска все главы тихо докачиваются в кэш, чтобы читать без интернета.
 */
import { shallowReactive } from "vue"
import type { ApiMeta, Gloss, Text, TextMeta, VocabFile } from "@/types/content"

export let META: ApiMeta = { version: "", built: "", gloss: "", vocab: "", texts: [] }

let gloss: Gloss | null = null
let vocab: VocabFile | null = null

export class ContentError extends Error {}

async function getJson<T>(url: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(url)
  } catch {
    throw new ContentError("offline")
  }
  if (!res.ok) throw new ContentError(`HTTP ${res.status}`)
  return (await res.json()) as T
}

const textUrl = (t: TextMeta) => `/api/text?id=${encodeURIComponent(t.id)}&h=${t.h ?? ""}`

/** Загрузить список текстов, глоссарий и словарь (до монтирования приложения). */
export async function initContent(): Promise<void> {
  META = await getJson<ApiMeta>("/api/content?part=meta")
  const [g, v] = await Promise.all([
    getJson<Gloss>(`/api/content?part=gloss&h=${META.gloss}`),
    getJson<VocabFile>(`/api/content?part=vocab&h=${META.vocab}`),
  ])
  gloss = g
  vocab = v
}

export const GLOSS = (): Gloss => gloss!
export const VOCAB = (): VocabFile => vocab!

const cache = shallowReactive(new Map<string, Text>())

export const textMeta = (id: string): TextMeta | undefined => META.texts.find(t => t.id === id)
export const cachedText = (id: string): Text | undefined => cache.get(id)

export async function loadText(id: string): Promise<Text | null> {
  const hit = cache.get(id)
  if (hit) return hit
  const m = textMeta(id)
  if (!m) return null
  try {
    const t = await getJson<Text>(textUrl(m))
    cache.set(id, t)
    return t
  } catch {
    return null
  }
}

/** Докачать все главы в кэш (для чтения без интернета). Идёт по одной, когда браузер свободен. */
export function prefetchAll(): void {
  if (!navigator.onLine) return
  const queue = [...META.texts]
  const idle = (fn: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 300))
  const next = () => {
    const t = queue.shift()
    if (!t || !navigator.onLine) return
    fetch(textUrl(t)).then(r => (r.ok ? r.arrayBuffer() : null), () => null).finally(() => idle(next))
  }
  setTimeout(() => idle(next), 3000)
}

/** Соседняя глава той же серии (d = -1 / +1). */
export function sibling(t: { id: string; series: string }, d: number): TextMeta | null {
  const list = META.texts.filter(x => x.series === t.series).sort((a, b) => a.num - b.num)
  const i = list.findIndex(x => x.id === t.id)
  return list[i + d] ?? null
}

/** Тексты по сериям в порядке texts.json. */
export function textsBySeries(): [string, TextMeta[]][] {
  const out = new Map<string, TextMeta[]>()
  for (const t of META.texts) {
    if (!out.has(t.series)) out.set(t.series, [])
    out.get(t.series)!.push(t)
  }
  return [...out.entries()]
}

/** Индекс записи глоссария для словоформы из текста (−1, если нет). */
export function glossIdx(w: string): number {
  const f = GLOSS().f
  if (w in f) return f[w]!
  const lw = w.toLowerCase()
  if (lw in f) return f[lw]!
  const cw = w.charAt(0).toUpperCase() + w.slice(1)
  if (cw in f) return f[cw]!
  for (const suf of ["en", "em", "er", "es", "e", "n", "s"]) {
    if (w.length > suf.length + 2 && w.endsWith(suf)) {
      const b = w.slice(0, -suf.length)
      if (b in f) return f[b]!
      if (/^[A-ZÄÖÜ]/.test(w) && b.toLowerCase() in f && !(b.charAt(0).toUpperCase() + b.slice(1).toLowerCase() in f)) return f[b.toLowerCase()]!
    }
  }
  return -1
}
