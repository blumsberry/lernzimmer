/* Копия прогресса: файлом, кодом или ссылкой (#import=…). Формат тот же, что в старой версии. */
import { META } from "./content"
import { useReading, type ReadState } from "@/stores/reading"
import { useSettings, type Settings } from "@/stores/settings"
import { useVocab, type CustomWord, type Drills, type VSettings } from "@/stores/vocab"
import type { CardState } from "@/types/content"

export interface Backup {
  app: "Lernzimmer"
  v: string
  at: string
  set: Settings
  read: ReadState
  vprog: Record<string, CardState>
  vset: VSettings
  drills: Drills
  words: Record<string, CustomWord>
}

export function backupObj(): Backup {
  const s = useSettings(), r = useReading(), v = useVocab()
  const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x))
  return { app: "Lernzimmer", v: META.version, at: new Date().toISOString(), set: plain(s.set), read: plain(r.read), vprog: plain(v.prog), vset: plain(v.vset), drills: plain(v.drills), words: plain(v.custom) }
}

export function restore(o: Partial<Backup> | null): void {
  if (!o || o.app !== "Lernzimmer") throw new Error("not a Lernzimmer backup")
  if (o.set) useSettings().replace(o.set)
  if (o.read) useReading().replace(o.read)
  useVocab().replace({ vprog: o.vprog, vset: o.vset, drills: o.drills, words: o.words })
}

export const encodeBackup = (o: Backup): string => {
  const bytes = new TextEncoder().encode(JSON.stringify(o))
  let bin = ""
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

export const decodeBackup = (code: string): Partial<Backup> => {
  const bin = atob(code.trim())
  const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes))
}

export function downloadBackup(): void {
  const blob = new Blob([JSON.stringify(backupObj())], { type: "application/json" })
  const u = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = u
  a.download = `Lernzimmer-progress-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { URL.revokeObjectURL(u); a.remove() }, 1500)
}
