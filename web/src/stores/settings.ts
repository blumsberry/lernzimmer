/* Настройки вида: тема (случайная при каждом запуске или закреплённая), размер текста. */
import { defineStore } from "pinia"
import { reactive, shallowRef, watch } from "vue"
import { LS } from "@/lib/storage"
import { applyThemeVars, season, themeById, THEMES, type Theme } from "@/lib/themes"
import { pick } from "@/lib/util"

export interface Settings {
  theme: string
  lastTheme: string
  fs: number
  noNight: boolean
  pool: "all" | "season"
}

export const DEF_SET: Settings = { theme: "random", lastTheme: "", fs: 19, noNight: false, pool: "all" }

export const useSettings = defineStore("settings", () => {
  const set = reactive<Settings>({ ...DEF_SET, ...LS.get<Partial<Settings>>("set", {}) })
  const theme = shallowRef<Theme>(THEMES[0]!)

  watch(set, v => LS.set("set", v), { deep: true })
  watch(() => set.fs, fs => document.documentElement.style.setProperty("--fs", (fs || 19) + "px"), { immediate: true })

  function apply(t: Theme) {
    theme.value = t
    applyThemeVars(t)
  }
  const randomPool = () => THEMES.filter(x => (set.noNight ? !x.dark : true) && (set.pool === "season" ? x.g === season() : true))

  /** При запуске: закреплённая тема или случайная, не такая, как в прошлый раз. */
  function chooseTheme() {
    let t = set.theme !== "random" ? themeById(set.theme) : undefined
    if (!t) {
      const pool = randomPool().filter(x => x.id !== set.lastTheme)
      t = pick(pool.length ? pool : THEMES)
    }
    set.lastTheme = t.id
    apply(t)
  }
  /** Двойной тап по зверьку: другая случайная тема (если тема не закреплена). */
  function shuffleTheme() {
    if (set.theme !== "random") return
    const pool = randomPool().filter(t => t.id !== theme.value.id)
    apply(pick(pool.length ? pool : THEMES))
    set.lastTheme = theme.value.id
  }
  function pinTheme(id: string) {
    const t = themeById(id)
    if (!t) return
    set.theme = id
    apply(t)
  }
  function toggleRandom() {
    set.theme = set.theme === "random" ? theme.value.id : "random"
  }
  function replace(o: Partial<Settings>) {
    Object.assign(set, DEF_SET, o)
  }

  return { set, theme, chooseTheme, shuffleTheme, pinTheme, toggleRandom, replace }
})
