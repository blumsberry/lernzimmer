/* Озвучка немецкого голосом браузера. */
import { useUi } from "@/stores/ui"

export const CAN_SPEAK = typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined"

export function speak(text: string): void {
  const ui = useUi()
  try {
    if (!CAN_SPEAK) { ui.toast("Озвучка недоступна"); return }
    const u = new SpeechSynthesisUtterance(text)
    u.lang = "de-DE"
    u.rate = 0.9
    const v = speechSynthesis.getVoices().find(x => /^de/i.test(x.lang))
    if (v) u.voice = v
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
  } catch {
    ui.toast("Озвучка недоступна")
  }
}
