/* Прогресс чтения: где остановилась, какие упражнения сделаны, выборы в интерактивных историях. */
import { defineStore } from "pinia"
import { reactive, watch } from "vue"
import { LS } from "@/lib/storage"
import type { Text } from "@/types/content"

export interface ReadState {
  last: { id: string } | null
  /** Первое видимое предложение по тексту */
  pos: Record<string, number>
  /** Сделанные упражнения: текст → номер упражнения → да/нет */
  done: Record<string, Record<string, boolean>>
  seen: Record<string, number>
  /** Выборы: текст → id выбора → вариант */
  ch?: Record<string, Record<string, string>>
}

const empty = (): ReadState => ({ last: null, pos: {}, done: {}, seen: {} })

export const useReading = defineStore("reading", () => {
  const read = reactive<ReadState>({ ...empty(), ...LS.get<Partial<ReadState>>("read", {}) })
  // сохраняем сразу (flush: "sync"), чтобы синхронизация видела изменения без задержки
  watch(read, v => LS.set("read", v), { deep: true, flush: "sync" })

  function opened(id: string) {
    read.last = { id }
    read.seen[id] = 1
  }
  // важно возвращать реактивные объекты (через read…), а не результат «??=» — иначе изменения не сохранятся
  function exDone(id: string): Record<string, boolean> {
    if (!read.done[id]) read.done[id] = {}
    return read.done[id]!
  }
  const doneCount = (id: string, exN: number) => {
    const d = read.done[id] ?? {}
    let n = 0
    for (let i = 0; i < exN; i++) if (d[i]) n++
    return n
  }
  function choices(id: string): Record<string, string> {
    if (!read.ch) read.ch = {}
    if (!read.ch[id]) read.ch[id] = {}
    return read.ch[id]!
  }
  function choose(id: string, c: string, k: string) { choices(id)[c] = k }
  function unchoose(id: string, c: string) { delete choices(id)[c] }

  /** Строчка для Claude: «Eingeschneit 1 → B · abab». */
  function choiceCode(t: Text): string {
    const st = choices(t.id), list = t.choices ?? []
    const fin = list.find(c => c.final)
    const small = list.filter(c => !c.final).map(c => st[c.id] ?? "?").join("")
    return `${t.series} ${t.num} → ${fin && st[fin.id] ? st[fin.id]!.toUpperCase() : "?"}${small ? " · " + small : ""}`
  }

  function replace(o: ReadState) {
    for (const k of Object.keys(read) as (keyof ReadState)[]) delete read[k]
    Object.assign(read, empty(), o)
  }

  return { read, opened, exDone, doneCount, choices, choose, unchoose, choiceCode, replace }
})
