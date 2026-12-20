/* Формат контента, который собирает scripts/content.ts из src/data. */

/** Абзац: номера предложений или место выбора (индекс в Text.choices). */
export type Para = number[] | { c: number }

export type Pair = [string, string]

export interface Sentence {
  de: string
  ru: string
  /** Устойчивые выражения в предложении: [нем., перевод] */
  ph?: Pair[]
}

export interface ChoiceOption {
  k: string
  de: string
  ru: string
  paras: Para[]
}

export interface Choice {
  id: string
  q: string
  qru: string
  /** Сюжетный выбор в конце главы */
  final: boolean
  opts: ChoiceOption[]
}

export interface Scene {
  h: string
  paras: Para[]
}

export interface ExerciseItem {
  n: string
  q: string
  a: string
  /** Что искать в тексте для кнопки «в тексте» */
  f?: string
}

export interface Exercise {
  t: string
  note?: string
  topics?: string[]
  box?: string
  items: ExerciseItem[]
}

export interface WordList {
  t: string
  items: Pair[]
}

export interface Text {
  id: string
  num: number
  title: string
  series: string
  scenes: Scene[]
  sents: Sentence[]
  choices?: Choice[]
  noex?: boolean
  ex?: Exercise[]
  words?: WordList[]
}

export interface TextMeta {
  id: string
  num: number
  title: string
  series: string
  /** Число предложений */
  n: number
  /** Число упражнений */
  exN: number
  noex?: boolean
  words?: WordList[]
  /** Метка версии главы (для кэша) — приходит из API */
  h?: string
}

export interface Meta {
  version: string
  built: string
  texts: TextMeta[]
}

/** Ответ GET /api/content?part=meta */
export interface ApiMeta extends Meta {
  /** Метки версий глоссария и словаря тренажёра */
  gloss: string
  vocab: string
}

export interface Gloss {
  /** [лемма, перевод] */
  e: Pair[]
  /** форма слова → индекс в e */
  f: Record<string, number>
}

/** [id, урок, часть речи, нем., формы, перевод, пример, мн. ч., 1 = только узнавание] */
export type CardRow = [string, number, string, string, string, string, string, string, number]

export interface Vocab {
  lessons: Record<string, string>
  cards: CardRow[]
  /** [инфинитив, Präsens er, Präteritum, Perfekt, перевод] */
  verbs: string[][]
  /** [id, глагол, предлог, падеж A|D, перевод, пример] */
  rek: string[][]
  /** [id, предложение с ___, правильный, неправильные через ;, пояснение] */
  kas: string[][]
  ort: string[][]
}

/** Состояние карточки: [ступень, день следующего показа, сколько раз забыта, день первого показа, время] */
export type CardState = number[]

export interface Seed {
  prog: Record<string, CardState>
  drills: Record<string, unknown>
  set: Record<string, unknown>
}

export interface VocabFile extends Vocab {
  /** Стартовый прогресс из старого тренажёра (больше не раздаётся через API) */
  seed?: Seed
}
