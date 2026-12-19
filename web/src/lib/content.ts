/* Контент приложения. Список текстов — сразу, словарики — до запуска, сами тексты — по требованию. */
import { shallowReactive } from "vue"
import metaJson from "@/content/meta.json"
import type { Gloss, Meta, Text, TextMeta, VocabFile } from "@/types/content"

export const META = metaJson as Meta

let gloss: Gloss | null = null
let vocab: VocabFile | null = null

/** Загрузить глоссарий и словарь тренажёра (вызывается один раз до монтирования приложения). */
export async function initContent(): Promise<void> {
  const [g, v] = await Promise.all([import("@/content/gloss.json"), import("@/content/vocab.json")])
  gloss = g.default as Gloss
  vocab = v.default as VocabFile
}

export const GLOSS = (): Gloss => gloss!
export const VOCAB = (): VocabFile => vocab!

const loaders = import.meta.glob<{ default: Text }>("../content/texts/*.json")
const cache = shallowReactive(new Map<string, Text>())

export const textMeta = (id: string): TextMeta | undefined => META.texts.find(t => t.id === id)
export const cachedText = (id: string): Text | undefined => cache.get(id)

export async function loadText(id: string): Promise<Text | null> {
  const hit = cache.get(id)
  if (hit) return hit
  const load = loaders[`../content/texts/${id}.json`]
  if (!load) return null
  const t = (await load()).default
  cache.set(id, t)
  return t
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
