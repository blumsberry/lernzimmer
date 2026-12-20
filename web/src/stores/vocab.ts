/* Тренажёр слов (интервальные повторения) и «Мои слова». Алгоритм перенесён из старой версии один в один. */
import { defineStore } from "pinia"
import { computed, markRaw, reactive, ref } from "vue"
import { VOCAB } from "@/lib/content"
import { LS } from "@/lib/storage"
import { norm, bare, nowSec, shuffle, today } from "@/lib/util"
import type { CardState } from "@/types/content"
import { useUi } from "./ui"

export type Pos = "n" | "v" | "a" | "d" | "p" | "x"
export interface Card {
  id: string
  /** Урок / группа (60 = «Мои слова») */
  l: number
  p: Pos | string
  de: string
  f: string
  ru: string
  ex: string
  pl: string
  /** 1 = только узнавание (не вписывать) */
  ps: number
  custom?: boolean
  src?: string
}
export interface CustomWord { de: string; ru: string; ex?: string; f?: string; p?: string; l?: number; src?: string; pl?: string }
export interface VSettings { off: number[]; perDay: number; typing: boolean; mix: "rand" | "ord"; len: number }
export type DrillType = "g" | "p" | "v" | "r" | "o" | "k" | "vr"
/** Запись тренажёра: [верно подряд, ошибок, день] */
export type DrillRec = number[]
export type Drills = Record<DrillType, Record<string, DrillRec>>
export type Rate = "no" | "mid" | "yes"
export type CheckResult = { kind: "empty" | "ok" | "half" | "bad" } | { kind: "syn"; other: Card }

export interface Session {
  reviews: Card[]; fresh: Card[]; again: { card: Card; at: number; mode: "de" | "ru"; probe?: boolean }[]
  step: number; done: number; newSeen: number; taken: number; limit: number; extra: number
  cur: Card | null; mode: "de" | "ru"; phase: "ask" | "back"; res: { kind: string } | null; typed: string
  retry: boolean; probe: boolean; syn: Card | null; finished: boolean
  stats: { rev: number; nw: number; no: number }
}

export const POS: Record<string, string> = { n: "существительное", v: "глагол", a: "прилагательное", d: "наречие", p: "выражение", x: "служебное слово" }
const IV = [0, 1, 3, 7, 14, 30, 60, 120]
export const DEF_V: VSettings = { off: [], perDay: 15, typing: true, mix: "rand", len: 20 }
export const DR0 = (): Drills => ({ g: {}, p: {}, v: {}, r: {}, o: {}, k: {}, vr: {} })

export function guessPos(de: string): Pos {
  return /^(der|die|das) /.test(de) ? "n" : /\s/.test(de) && !/^sich \S+$/.test(de) ? "p" : /^[a-zäöü].*(en|ern|eln)$/.test(de) ? "v" : "x"
}
export const srcTag = (c: Card) => (c.l === 60 ? "мои слова" : c.l === 21 ? "дополнения" : c.l > 30 ? "из книг" : "урок " + c.l)

export const useVocab = defineStore("vocab", () => {
  const V = VOCAB()
  const BASE: Card[] = V.cards.map(c => markRaw({ id: c[0], l: c[1], p: c[2], de: c[3], f: c[4], ru: c[5], ex: c[6], pl: c[7], ps: c[8] }))
  const LESSON_NAMES: Record<number, string> = { ...Object.fromEntries(Object.entries(V.lessons).map(([k, v]) => [+k, v])), 60: "Мои слова" }

  const custom = ref<Record<string, CustomWord>>(LS.get("words", {}))
  const vset = reactive<VSettings>({ ...DEF_V, ...LS.get<Partial<VSettings>>("vset", {}) })
  const drills = ref<Drills>({ ...DR0(), ...LS.get<Partial<Drills>>("drills", {}) })
  const storedProg = LS.get<Record<string, CardState> | null>("vprog", null)
  const prog = ref<Record<string, CardState>>(storedProg ?? { ...(V.seed?.prog ?? {}) })
  if (storedProg === null && V.seed) {
    // первый запуск: прогресс из прежнего тренажёра «Kamyanowa Wortschatz» (если он есть в данных)
    const sd = V.seed.drills as Record<string, unknown>
    for (const k in sd) {
      const cur = drills.value[k as DrillType]
      if (cur && typeof sd[k] === "object") drills.value[k as DrillType] = { ...(sd[k] as Record<string, DrillRec>), ...cur }
    }
    LS.set("vprog", prog.value)
    LS.set("drills", drills.value)
  }
  function saveV() {
    LS.set("vprog", prog.value); LS.set("vset", vset); LS.set("drills", drills.value); LS.set("words", custom.value)
  }

  /* ---- карточки ---- */
  const CARDS = computed<Card[]>(() => BASE.concat(Object.entries(custom.value).map(([id, w]) => markRaw({
    id, l: w.l || 60, p: w.p || guessPos(w.de), de: w.de, f: w.f || "", ru: w.ru, ex: w.ex || "", pl: w.pl || "", ps: 0, custom: true, src: w.src || "",
  }))))
  const BY_ID = computed(() => new Map(CARDS.value.map(c => [c.id, c])))
  const LESSONS = computed(() => [...new Set(CARDS.value.map(c => c.l))].sort((a, b) => a - b))
  /** Существительные для тренажёра рода (по одному на слово) */
  const NOUN1 = computed(() => {
    const seen = new Set<string>(), out: Card[] = []
    for (const c of CARDS.value) {
      if (c.p !== "n" || !/^(der|die|das) [A-ZÄÖÜ]/.test(c.de) || c.de.includes(" / ") || /^die \S+ \(Pl/.test(c.de)) continue
      const k = c.de.slice(4)
      if (seen.has(k)) continue
      seen.add(k); out.push(c)
    }
    return out
  })
  const PLUR = computed(() => CARDS.value.filter(c => c.p === "n" && c.pl && /^(der|die|das) /.test(c.de)))

  const st = (c: Card): CardState | undefined => prog.value[c.id]
  const isOn = (c: Card) => !vset.off.includes(c.l)
  const isNew = (c: Card) => !st(c)
  const isDue = (c: Card, t: number) => { const s = st(c); return !!s && s[0]! < 9 && s[1]! <= t }
  const activeCards = () => CARDS.value.filter(isOn)
  const newQueue = () => { const list = activeCards().filter(isNew); return vset.mix === "rand" ? shuffle(list) : list }
  function unknownToday(t: number) {
    let n = 0
    for (const id in prog.value) { const s = prog.value[id]!; if (s[3] === t && s[0]! <= 2) n++ }
    return n
  }
  function rate(card: Card, r: Rate, fresh: boolean) {
    const t = today()
    let s = st(card)
    const wasNew = !s
    if (!s) s = [0, t, 0, t, 0]
    if (r === "no") { if (!wasNew && fresh) s[2]!++; s[0] = 1; s[1] = t + 1 }
    else if (fresh) {
      if (r === "mid") s[0] = wasNew ? 2 : Math.max(1, s[0]!)
      else s[0] = wasNew ? 3 : Math.min(7, s[0]! + 1)
      let iv = IV[s[0]!]!
      if (iv >= 14) iv = Math.round(iv * (0.9 + Math.random() * 0.2))
      s[1] = t + iv
    }
    s[4] = nowSec()
    prog.value[card.id] = s
    saveV()
  }

  /* ---- проверка вписанного слова ---- */
  const altsOf = (c: Card) => c.de.split(" / ").map(norm)
  const ruWords = (c: Card) => c.ru.toLowerCase().replace(/\(.*?\)/g, " ").split(/[^а-яё]+/).filter(w => w.length > 3)
  function check(card: Card, typed: string): CheckResult {
    const a = norm(typed)
    if (!a) return { kind: "empty" }
    const want = altsOf(card)
    if (want.includes(a)) return { kind: "ok" }
    if (want.some(w => bare(w) === bare(a) && bare(w) !== w)) return { kind: "half" }
    const mine = new Set(ruWords(card))
    const other = CARDS.value.find(c => c !== card && altsOf(c).includes(a) && ruWords(c).some(w => mine.has(w)))
    if (other) return { kind: "syn", other }
    return { kind: "bad" }
  }

  /* ---- урок ---- */
  const ss = ref<Session | null>(null)
  function startSession(extra = 0) {
    const t = today()
    const due = shuffle(activeCards().filter(c => isDue(c, t)))
    ss.value = {
      reviews: due, fresh: newQueue(), again: [], step: 0, done: 0, newSeen: 0, taken: 0, limit: vset.len, extra,
      cur: null, mode: "de", phase: "ask", res: null, typed: "", retry: false, probe: false, syn: null, finished: false,
      stats: { rev: 0, nw: 0, no: 0 },
    }
    nextCard()
  }
  function newAllowed(S: Session) {
    return S.fresh.length > 0 && unknownToday(today()) < vset.perDay + S.extra && S.newSeen < (vset.perDay + S.extra) * 5
  }
  function modeFor(c: Card): "de" | "ru" {
    const s = st(c)
    if (c.ps) return "de"
    if (!s || s[0]! <= 1) return "de"
    if (s[0]! >= 5 && (parseInt(String(c.id).replace(/[^0-9a-f]/g, "").slice(0, 4) || "1", 16) + s[1]!) % 4 === 0) return "de"
    return "ru"
  }
  function nextCard() {
    const S = ss.value!
    S.step++; S.phase = "ask"; S.res = null; S.typed = ""; S.retry = false; S.probe = false; S.syn = null
    const ready = S.again.findIndex(a => a.at <= S.step)
    let card: Card | null = null
    let item: Session["again"][number] | null = null
    if (ready >= 0) item = S.again.splice(ready, 1)[0]!
    else if (S.taken < S.limit && S.reviews.length && !(S.taken % 4 === 3 && newAllowed(S))) { card = S.reviews.shift()!; S.taken++ }
    else if (S.taken < S.limit && newAllowed(S)) { card = S.fresh.shift()!; S.newSeen++; S.taken++ }
    else if (S.taken < S.limit && S.reviews.length) { card = S.reviews.shift()!; S.taken++ }
    else if (S.again.length) item = S.again.shift()!
    if (item) { card = item.card; S.mode = item.mode; S.probe = !!item.probe; S.retry = !item.probe }
    else if (card) S.mode = modeFor(card)
    S.cur = card
    if (!card) { S.finished = true; useUi().confetti() }
  }
  function answerCard(r: Rate) {
    const S = ss.value
    const c = S?.cur
    if (!S || !c || S.phase !== "back") return
    const wasNew = isNew(c)
    if (wasNew && S.mode === "de" && r === "yes" && !c.ps) {
      S.again.push({ card: c, at: S.step + 3, mode: "ru", probe: true }); S.done++; nextCard(); return
    }
    rate(c, r, !S.retry)
    if (wasNew && S.mode === "de" && r === "mid" && !c.ps) { const s = st(c)!; s[0] = 1; s[1] = today() + 1; saveV() }
    if (!S.retry) { if (wasNew) S.stats.nw++; else S.stats.rev++; if (r === "no") S.stats.no++ }
    if (r === "no") S.again.push({ card: c, at: S.step + 4, mode: S.mode })
    S.done++
    nextCard()
  }
  /** Показать ответ; typed — что вписано (null — без вписывания). */
  function revealCard(typed: string | null) {
    const S = ss.value!
    const c = S.cur!
    if (typed != null && typed.trim()) {
      const res = check(c, typed)
      if (res.kind === "syn") { S.syn = res.other; S.typed = ""; useUi().toast("Синоним 🙂 Нужно другое слово"); return }
      S.res = res; S.typed = typed.trim()
    } else S.res = null
    S.syn = null; S.phase = "back"
  }
  function dunno() {
    revealCard(null)
    const S = ss.value!
    S.res = { kind: "bad" }; S.typed = "—"
  }
  const endSession = () => { ss.value = null }

  /* ---- мои слова ---- */
  function addWord(w: CustomWord): string | null {
    const de = (w.de || "").trim(), ru = (w.ru || "").trim()
    if (!de || !ru) return null
    const ex = Object.entries(custom.value).find(([, x]) => x.de === de)
    if (ex) return ex[0]
    const id = "u" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36)
    custom.value[id] = { de, ru, ex: w.ex || "", f: w.f || "", p: w.p || guessPos(de), l: 60, src: w.src || "" }
    saveV()
    return id
  }
  const allDe = computed(() => new Set([...BASE.map(c => c.de), ...Object.values(custom.value).map(x => x.de)]))
  const hasWord = (de: string) => allDe.value.has(de)
  function removeWord(id: string) { delete custom.value[id]; delete prog.value[id]; saveV() }

  /* ---- настройки урока ---- */
  function toggleLesson(l: number) { vset.off = vset.off.includes(l) ? vset.off.filter(x => x !== l) : vset.off.concat(l); saveV() }
  function setV<K extends keyof VSettings>(k: K, v: VSettings[K]) { vset[k] = v; saveV() }

  /** Данные из облака: без сброса текущего урока. */
  function applySynced(o: { vprog?: Record<string, CardState>; vset?: Partial<VSettings>; drills?: Partial<Drills>; words?: Record<string, CustomWord> }) {
    if (o.vprog) prog.value = o.vprog
    if (o.vset) Object.assign(vset, DEF_V, o.vset)
    if (o.drills) drills.value = { ...DR0(), ...o.drills }
    if (o.words) custom.value = o.words
    saveV()
  }

  function replace(o: { vprog?: Record<string, CardState>; vset?: Partial<VSettings>; drills?: Partial<Drills>; words?: Record<string, CustomWord> }) {
    if (o.vprog) prog.value = o.vprog
    if (o.vset) Object.assign(vset, DEF_V, o.vset)
    if (o.drills) drills.value = { ...DR0(), ...o.drills }
    if (o.words) custom.value = o.words
    ss.value = null
    saveV()
  }

  return {
    BASE, LESSON_NAMES, CARDS, BY_ID, LESSONS, NOUN1, PLUR, custom, vset, drills, prog, saveV,
    st, isOn, isNew, isDue, activeCards, unknownToday, check, ss, startSession, answerCard, revealCard, dunno, endSession,
    addWord, hasWord, removeWord, toggleLesson, setV, replace, applySynced,
  }
})
