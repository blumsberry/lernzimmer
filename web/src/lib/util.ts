/* Общие мелочи: перемешивание, даты, нормализация немецкого, разбор заголовков слов. */

export function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!

export function plural(n: number, one: string, few: string, many: string): string {
  const m = n % 100, k = n % 10
  return m > 10 && m < 20 ? many : k === 1 ? one : k >= 2 && k <= 4 ? few : many
}

/** Номер дня; новый день начинается в 4 утра по местному времени. */
export function today(): number {
  const d = new Date()
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000 - 4 * 3600000) / 86400000)
}

export const nowSec = (): number => Math.floor(Date.now() / 1000)

export function greet(): string {
  const hr = new Date().getHours()
  return hr < 5 ? "Gute Nacht! 🌙" : hr < 11 ? "Guten Morgen! ☀️" : hr < 18 ? "Hallo! 🌸" : "Guten Abend! ✨"
}

/** Сравнение ответов: регистр, умлауты, знаки препинания не важны. */
export function norm(x: string): string {
  return String(x).toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[.…!?,;:„“"«»()]/g, " ").replace(/\s+/g, " ").trim()
}

export const bare = (x: string): string => x.replace(/^(der|die|das|sich) /, "")

/** Слова в немецком предложении. */
export const TOKEN_RE = /[A-Za-zÄÖÜäöüßéèàçıİ]+(?:-[A-Za-zÄÖÜäöüßéèàçıİ]+)*/g

export const escapeHtml = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]!)

/** HTML предложения: каждое слово в <span class="w">. */
export function sentenceHtml(de: string): string {
  let out = "", last = 0
  for (const m of de.matchAll(TOKEN_RE)) {
    out += escapeHtml(de.slice(last, m.index)) + `<span class="w">${escapeHtml(m[0])}</span>`
    last = m.index + m[0].length
  }
  return out + escapeHtml(de.slice(last))
}

/** Заголовок из списка слов без уровня [A2] и скобок с формами. */
export function cleanHead(de: string): string {
  return de.replace(/\s*\[[A-C]\d\]\s*/g, " ").replace(/\s*\((?:[^()]*|\([^()]*\))*\)\s*/g, " ").replace(/\s+/g, " ").trim()
}

export const cleanLemma = (head: string): string => cleanHead(head).replace(/-$/, "").trim()

/** Содержимое скобок верхнего уровня. */
export function topParens(s: string): string[] {
  const out: string[] = []
  let d = 0, st = -1
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(") { if (d === 0) st = i; d++ }
    else if (s[i] === ")" && d > 0) { d--; if (d === 0) out.push(s.slice(st + 1, i)) }
  }
  return out
}

export const wlFormsOf = (de: string): string =>
  topParens(de).filter(x => !/^(Adjektiv|A|D|Pl\.|Sg\.|=)$/.test(x.trim())).join("; ")

export type Article = "der" | "die" | "das"

/** «der Tisch» → артикль отдельно, чтобы покрасить его по роду. */
export function splitArticle(de: string): { art: Article | null; rest: string } {
  const m = String(de).match(/^(der|die|das) (.*)$/)
  return m ? { art: m[1] as Article, rest: m[2]! } : { art: null, rest: String(de) }
}

/** «Das ist für ___ Bruder.» → куски вокруг пропусков. */
export const gapParts = (q: string): string[] => q.split(/_{3,}/)

export interface OnlineLink { url: string; name: string }

export function onlineLinks(q: string): OnlineLink[] {
  const cyr = /[а-яё]/i.test(q), e = encodeURIComponent(q.replace(/^(der|die|das) /, ""))
  const L: OnlineLink[] = [{
    url: cyr ? `https://translate.google.com/?sl=ru&tl=de&text=${encodeURIComponent(q)}` : `https://translate.google.com/?sl=de&tl=ru&text=${encodeURIComponent(q)}`,
    name: "Google",
  }]
  if (!cyr) {
    L.push({ url: `https://de.pons.com/%C3%BCbersetzung/deutsch-russisch/${e}`, name: "PONS" },
      { url: `https://www.dwds.de/wb/${e}`, name: "DWDS" },
      { url: `https://de.wiktionary.org/wiki/${e}`, name: "Wiktionary" })
  } else {
    L.push({ url: `https://de.pons.com/%C3%BCbersetzung/russisch-deutsch/${encodeURIComponent(q)}`, name: "PONS" })
  }
  return L
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
