/* Тренажёры грамматики: род, мн. число, формы глаголов, падежи, предлоги, управление глаголов. */
import { defineStore } from "pinia"
import { markRaw, ref } from "vue"
import { VOCAB } from "@/lib/content"
import { norm, shuffle, today } from "@/lib/util"
import { useUi } from "./ui"
import { useVocab, type Card, type DrillRec, type DrillType } from "./vocab"

export interface Verb { inf: string; pres: string; prat: string; perf: string; ru: string }
export interface Rek { id: string; verb: string; prep: string; kas: "A" | "D"; ru: string; ex: string }
export interface ChoiceItem { id: string; q: string; a: string; wrong: string[]; note: string }
export type DrillItem = Card | Verb | Rek | ChoiceItem

export const PREPS = ["an", "auf", "aus", "bei", "für", "gegen", "in", "mit", "nach", "über", "um", "von", "vor", "zu"]
export const TWOWAY = ["an", "auf", "in", "über", "vor"]
export const FIXCASE: Record<string, string> = { für: "A", um: "A", gegen: "A", aus: "D", bei: "D", mit: "D", nach: "D", von: "D", zu: "D" }
export const KASNAME: Record<string, string> = { A: "Akkusativ", D: "Dativ" }

export interface DrillDef { em: string; name: string; what: string; n: number; pool: () => DrillItem[]; key: (x: never) => string }

export interface DrillRun {
  type: DrillType
  items: DrillItem[]
  i: number
  phase: "ask" | "back"
  ok: boolean
  given: string | string[] | null
  res: boolean[] | null
  right: number
  wrong: DrillItem[]
  /** Управление глаголов: 0 — предлог, 1 — падеж */
  step: number
  opts: string[] | null
  /** Узнай глагол: показанная форма */
  form: string
  finished: boolean
}

const GEN_RULES: [RegExp, string, string][] = [
  [/(ung|heit|keit|schaft|ion|tät|ik|ie|ur|ei)$/, "die", "Суффикс -$1: женский род."],
  [/(chen|lein|zeug|ment|um)$/, "das", "На -$1: средний род."],
  [/(ling|ist|ent|or|ismus)$/, "der", "На -$1: мужской род."],
]
export function genderTip(c: Card): string {
  const art = c.de.slice(0, 3), noun = c.de.slice(4)
  for (const [re, g, text] of GEN_RULES) { const m = noun.match(re); if (m && g === art) return text.replace("$1", m[1]!) }
  if (/in$/.test(noun) && art === "die" && /-nen/.test(c.f)) return "Суффикс -in: женский род, мн. ч. -nen."
  if (/e$/.test(noun) && art === "die") return "Слова на -e чаще всего женского рода."
  return ""
}

/** Все допустимые варианты формы: «hat gebacken (auch: gebackt)» → hat gebacken, hat gebackt. */
export function formAlts(s: string): string[] {
  const out = new Set<string>()
  const base = s.replace(/\s*\(.*?\)/g, "").trim()
  out.add(norm(base))
  const aux = (base.match(/^(hat|ist)\s/) || [])[0] || ""
  for (const m of s.matchAll(/\(([^)]*)\)/g)) {
    for (let p of m[1]!.split(/[,;]/)) {
      p = p.replace(/^auch:\s*/, "").trim()
      if (!p) continue
      if (aux && !/^(hat|ist)\s/.test(p) && /^ge|^[a-zäöü]+$/.test(p)) p = aux + p
      out.add(norm(p))
    }
  }
  return [...out]
}

export const useDrills = defineStore("drills", () => {
  const voc = useVocab()
  const V = VOCAB()
  const VERBS: Verb[] = V.verbs.map(v => markRaw({ inf: v[0]!, pres: v[1]!, prat: v[2]!, perf: v[3]!, ru: v[4]! }))
  const REK: Rek[] = V.rek.map(x => markRaw({ id: x[0]!, verb: x[1]!, prep: x[2]!, kas: x[3] as "A" | "D", ru: x[4]!, ex: x[5]! }))
  const mkChoice = (x: string[]): ChoiceItem => markRaw({ id: x[0]!, q: x[1]!, a: x[2]!, wrong: x[3]!.split(";"), note: x[4]! })
  const KAS = V.kas.map(mkChoice), ORT = V.ort.map(mkChoice)

  const DRILL: Record<DrillType, DrillDef> = {
    v: { em: "🔁", name: "Формы неправильных глаголов", what: "Инфинитив → Präsens (er), Präteritum, Perfekt.", n: 10, pool: () => VERBS, key: (v: Verb) => v.inf },
    vr: { em: "🕵️", name: "Узнай глагол", what: "Форма Präteritum или Perfekt → выбери инфинитив.", n: 15, pool: () => VERBS.filter(v => !/^(sein|haben|werden)$/.test(v.inf)), key: (v: Verb) => v.inf },
    k: { em: "🧩", name: "Падеж после предлога", what: "Akkusativ или Dativ: für den, mit dem, auf den или auf dem.", n: 15, pool: () => KAS, key: (x: ChoiceItem) => x.id },
    o: { em: "📍", name: "Предлог с существительным", what: "Где, куда, откуда: zum Arzt, beim Arzt, vom Arzt.", n: 15, pool: () => ORT, key: (x: ChoiceItem) => x.id },
    r: { em: "🔗", name: "Управление глаголов", what: "Глагол → предлог, а для an, auf, in, über, vor ещё и падеж.", n: 15, pool: () => REK, key: (x: Rek) => x.id },
    g: { em: "🎀", name: "Род существительных", what: "Слово без артикля → der, die или das.", n: 20, pool: () => voc.NOUN1.filter(voc.isOn), key: (c: Card) => c.id },
    p: { em: "👯", name: "Множественное число", what: "Существительное → форма множественного числа.", n: 15, pool: () => voc.PLUR.filter(voc.isOn), key: (c: Card) => c.id },
  }
  const keyOf = (type: DrillType, it: DrillItem) => (DRILL[type].key as (x: DrillItem) => string)(it)
  const isDrillType = (t: string): t is DrillType => t in DRILL

  const q = ref<DrillRun | null>(null)

  function startDrill(type: DrillType) {
    const d = DRILL[type], rec = voc.drills[type] || {}
    const scored = d.pool().map(it => {
      const r = rec[keyOf(type, it)]
      return { it, s: (r ? r[1]! * 2 - r[0]! * 1.5 : 1) + Math.random() * 2 }
    })
    scored.sort((a, b) => b.s - a.s)
    const items = shuffle(scored.slice(0, d.n).map(x => x.it))
    q.value = { type, items, i: 0, phase: "ask", ok: false, given: null, res: null, right: 0, wrong: [], step: 0, opts: null, form: "", finished: items.length === 0 }
    prepare()
  }
  /** Варианты ответа для текущего вопроса. */
  function prepare() {
    const Q = q.value
    if (!Q || Q.finished) return
    const it = Q.items[Q.i]!
    if (Q.type === "vr") {
      const v = it as Verb
      Q.form = Math.random() < 0.5 ? v.prat.replace(/\s*\(.*\)/, "") : v.perf.replace(/\s*\(.*\)/, "")
      const others = shuffle(VERBS.filter(x => x.inf !== v.inf)).slice(0, 3).map(x => x.inf)
      Q.opts = shuffle([v.inf, ...others])
    } else if (Q.type === "k" || Q.type === "o") {
      const c = it as ChoiceItem
      Q.opts = shuffle([c.a, ...c.wrong])
    }
  }
  function mark(ok: boolean) {
    const Q = q.value!
    const it = Q.items[Q.i]!, k = keyOf(Q.type, it)
    const r: DrillRec = (voc.drills[Q.type][k] || [0, 0, 0]).slice()
    if (ok) { r[0]!++; Q.right++ } else { r[0] = 0; r[1]!++; Q.wrong.push(it) }
    r[2] = today()
    voc.drills[Q.type][k] = r
    voc.saveV()
    Q.ok = ok; Q.phase = "back"
    if (ok && (Q.type === "g" || Q.type === "k" || Q.type === "o" || Q.type === "vr")) {
      const at = Q.i, ty = Q.type
      setTimeout(() => { const cur = q.value; if (cur && cur === Q && cur.type === ty && cur.i === at && cur.phase === "back" && !cur.finished) next() }, 900)
    }
  }
  function next() {
    const Q = q.value!
    Q.i++; Q.phase = "ask"; Q.given = null; Q.step = 0; Q.opts = null; Q.res = null
    if (Q.i >= Q.items.length) {
      Q.finished = true
      if (Q.right === Q.items.length) useUi().confetti()
    } else prepare()
  }

  /* ---- ответы ---- */
  const cur = () => q.value!.items[q.value!.i]!
  function pickGender(a: string) { const Q = q.value!; if (Q.phase !== "ask") return; Q.given = a; mark(a === (cur() as Card).de.slice(0, 3)) }
  function pickVerb(o: string) { const Q = q.value!; if (Q.phase !== "ask") return; Q.given = o; mark(o === (cur() as Verb).inf) }
  function pickOption(i: number) { const Q = q.value!; if (Q.phase !== "ask") return; Q.given = Q.opts![i]!; mark(Q.given === (cur() as ChoiceItem).a) }
  function pickPrep(p: string) {
    const Q = q.value!
    if (Q.phase !== "ask") return
    const it = cur() as Rek
    if (p !== it.prep) { Q.given = p; mark(false) }
    else if (TWOWAY.includes(p)) Q.step = 1
    else { Q.given = p; mark(true) }
  }
  function pickCase(k: string) { const Q = q.value!; const it = cur() as Rek; Q.given = it.prep + " + " + KASNAME[k]; mark(k === it.kas) }
  function checkPlural(v: string) {
    const Q = q.value!, it = cur() as Card
    Q.given = v
    const want = it.pl.split(" / ").map(x => norm(x.replace(/^die /, "")))
    mark(want.includes(norm(v.replace(/^die /i, ""))))
  }
  function checkVerb(given: string[]) {
    const Q = q.value!, it = cur() as Verb, want = [it.pres, it.prat, it.perf]
    Q.given = given
    Q.res = want.map((w, i) => formAlts(w).includes(norm(given[i]!.replace(/^(er|sie|es)\s+/i, ""))))
    mark(Q.res.every(Boolean))
  }
  function skip() {
    const Q = q.value!
    if (Q.type === "v") { Q.given = ["", "", ""]; Q.res = [false, false, false] } else Q.given = "—"
    mark(false)
  }
  const stop = () => { q.value = null }

  return {
    VERBS, REK, KAS, ORT, DRILL, keyOf, isDrillType, q, startDrill, next, stop,
    pickGender, pickVerb, pickOption, pickPrep, pickCase, checkPlural, checkVerb, skip,
  }
})
