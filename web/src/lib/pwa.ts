/* Работа без интернета и автообновление (service worker из vite-plugin-pwa). */
import { ref } from "vue"
import { registerSW } from "virtual:pwa-register"
import { useUi } from "@/stores/ui"

const T0 = Date.now()
/** Новая версия скачана и ждёт — показать плашку «Обновить». */
export const updateReady = ref(false)
let registration: ServiceWorkerRegistration | undefined
let updateSW: ((reload?: boolean) => Promise<void>) | undefined

/** isIdle — ничего не читается и не тренируется прямо сейчас (тогда можно перезагрузить сразу). */
export function initPWA(isIdle: () => boolean): void {
  if (!("serviceWorker" in navigator)) return
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      if (Date.now() - T0 < 12000 && isIdle()) {
        useUi().toast("Загружаю новую версию ✨", 1500)
        setTimeout(() => void updateSW?.(true), 700)
      } else updateReady.value = true
    },
    onRegisteredSW(_url, r) {
      registration = r
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void r?.update().catch(() => {})
      })
    },
  })
}

export function applyUpdate(): void {
  if (updateSW) void updateSW(true)
  else location.reload()
}

export async function checkUpdate(): Promise<void> {
  const ui = useUi()
  if (!registration) { ui.toast("Проверка недоступна 🙈"); return }
  ui.toast("Проверяю… 🔎", 1500)
  try {
    await registration.update()
    if (!registration.installing && !registration.waiting) {
      setTimeout(() => { if (!updateReady.value) ui.toast("У тебя последняя версия 🌸") }, 2500)
    }
  } catch {
    ui.toast("Нет интернета 🙈")
  }
}
