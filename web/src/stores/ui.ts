/* Всплывающие штуки: тост, конфетти, нижняя шторка с переводом. */
import { defineStore } from "pinia"
import { ref, shallowRef } from "vue"
import { router } from "@/router"
import { pick } from "@/lib/util"

export interface DictItem { de: string; ru: string; f?: string; ex?: string; src: string; k?: string; kr?: string }

export type SheetData =
  | { kind: "word"; textId: string; i: number; word: string }
  | { kind: "sent"; textId: string; i: number }
  | { kind: "dict"; item: DictItem }

export interface ConfettiPiece { id: number; em: string; left: number; delay: number }

export const useUi = defineStore("ui", () => {
  /* ---- тост ---- */
  const toastMsg = ref("")
  const toastOn = ref(false)
  let toastTimer = 0
  function toast(msg: string, ms = 1800) {
    toastMsg.value = msg
    toastOn.value = true
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => (toastOn.value = false), ms)
  }

  /* ---- конфетти ---- */
  const confettiPieces = ref<ConfettiPiece[]>([])
  let confettiId = 0
  function confetti() {
    const em = ["💖", "✨", "🌸", "⭐", "🎀", "💫"]
    const batch = Array.from({ length: 18 }, () => ({ id: ++confettiId, em: pick(em), left: Math.random() * 100, delay: Math.random() * 0.6 }))
    confettiPieces.value = [...confettiPieces.value, ...batch]
    const ids = new Set(batch.map(b => b.id))
    setTimeout(() => (confettiPieces.value = confettiPieces.value.filter(p => !ids.has(p.id))), 3200)
  }

  /* ---- шторка ----
     Открытая шторка — это отдельный шаг истории (?s=1), поэтому кнопка «назад» сначала закрывает её. */
  const sheet = shallowRef<SheetData | null>(null)
  const anchor = shallowRef<HTMLElement | null>(null)
  function openSheet(data: SheetData, el?: HTMLElement | null) {
    sheet.value = data
    anchor.value = el ?? null
    const r = router.currentRoute.value
    if (!r.query.s) void router.push({ path: r.path, query: { ...r.query, s: "1" }, hash: r.hash })
  }
  function closeSheet() {
    if (router.currentRoute.value.query.s) router.back()
    else sheet.value = null
  }
  /** Вызывается роутером: без ?s шторки нет. */
  function syncSheet(hasS: boolean) {
    if (!hasS) { sheet.value = null; anchor.value = null }
  }

  /** Поиск фразы в тексте после перехода из заданий («📍 в тексте»). */
  const pendingFind = ref<string | null>(null)

  return { toastMsg, toastOn, toast, confettiPieces, confetti, sheet, anchor, openSheet, closeSheet, syncSheet, pendingFind }
})
