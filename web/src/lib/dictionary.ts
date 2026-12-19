/* Поиск по всем словарикам приложения (немецкий или русский, умлауты можно писать как ae/oe/ue). */
import { GLOSS, META, glossIdx } from "./content"
import { bare, cleanHead, cleanLemma, norm, wlFormsOf } from "./util"
import type { DictItem } from "@/stores/ui"
import type { Card, CustomWord } from "@/stores/vocab"
import type { Verb } from "@/stores/drills"

const fold = (s: string) => norm(s).replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u")
const index = (it: DictItem): DictItem => ({ ...it, k: fold(bare(it.de.toLowerCase())), kr: it.ru.toLowerCase() })

let baseItems: DictItem[] | null = null

function buildBase(cards: Card[], verbs: Verb[]): DictItem[] {
  const items: DictItem[] = []
  for (const [de, ru] of GLOSS().e) items.push({ de, ru, src: "из текстов" })
  for (const c of cards) {
    items.push({ de: c.de, ru: c.ru, f: [c.f, c.pl ? "мн. " + c.pl : ""].filter(Boolean).join(" · "), ex: c.ex,
      src: c.l > 30 ? "из книг" : c.l === 21 ? "Kamyanowa, доп." : "Kamyanowa, урок " + c.l })
  }
  for (const v of verbs) items.push({ de: v.inf, ru: v.ru, f: `${v.pres} · ${v.prat} · ${v.perf}`, src: "неправильные глаголы" })
  for (const t of META.texts) for (const wl of t.words ?? []) for (const [de, ru] of wl.items) {
    items.push({ de: cleanHead(de), ru, f: wlFormsOf(de), src: t.series + " " + t.num })
  }
  return items.map(index)
}

export function searchDict(qRaw: string, cards: Card[], verbs: Verb[], custom: Record<string, CustomWord>): DictItem[] {
  const q = qRaw.trim()
  if (!q) return []
  baseItems ??= buildBase(cards, verbs)
  const all = baseItems.concat(Object.values(custom).map(w => index({ de: w.de, ru: w.ru, ex: w.ex, src: "мои слова" })))
  const cyr = /[а-яё]/i.test(q)
  const k = cyr ? q.toLowerCase() : fold(bare(q.toLowerCase()))
  let res: { it: DictItem; s: number }[] = []
  if (!cyr) {
    const gi = glossIdx(q)
    if (gi >= 0) {
      const [de, ru] = GLOSS().e[gi]!
      res.push({ it: { de, ru, src: "форма «" + q + "» из текстов" }, s: -1 })
      const hk = fold(bare(cleanLemma(de).toLowerCase()))
      for (const it of all) if (it.k === hk && it.src !== "из текстов") res.push({ it, s: -0.5 })
    }
  }
  const re = cyr ? new RegExp("(^|[^а-яё])" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) : null
  for (const it of all) {
    const hay = (cyr ? it.kr : it.k)!
    const p = hay.indexOf(k)
    if (p < 0) continue
    let s = p === 0 ? (hay.length === k.length ? 0 : 1) : 2
    if (re) s = re.test(hay) ? (s === 2 ? 1.5 : s) : 3
    res.push({ it, s: s + hay.length / 1000 })
  }
  res.sort((a, b) => a.s - b.s || (a.it.f ? 0 : 1) - (b.it.f ? 0 : 1))
  for (const r of res) if (!r.it.f) {
    const better = res.find(x => x.it.f && x.it.de === r.it.de && x.it.ru === r.it.ru)
    if (better) r.it = better.it
  }
  const seen = new Set<string>()
  res = res.filter(r => { const key = r.it.de + "|" + r.it.ru; if (seen.has(key)) return false; seen.add(key); return true })
  return res.slice(0, 60).map(r => r.it)
}
