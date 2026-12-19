/*
 * Навигация. У каждого экрана свой адрес, поэтому системная кнопка «назад» на телефоне
 * работает как в обычном приложении:
 *  - открытая шторка с переводом — отдельный шаг истории (?s=1), «назад» сначала закрывает её;
 *  - вкладки внизу не копят историю: из любой вкладки «назад» ведёт туда, где была во вкладке «Тексты»;
 *  - на главном экране «назад» закрывает приложение.
 */
import { reactive } from "vue"
import { createRouter, createWebHistory, type RouteLocationNormalizedLoaded, type RouteLocationRaw } from "vue-router"
import TextsView from "@/views/TextsView.vue"
import TextView from "@/views/TextView.vue"
import WordsView from "@/views/WordsView.vue"
import LessonView from "@/views/LessonView.vue"
import DrillsView from "@/views/DrillsView.vue"
import DrillRunView from "@/views/DrillRunView.vue"
import CheatView from "@/views/CheatView.vue"
import DictView from "@/views/DictView.vue"
import SettingsView from "@/views/SettingsView.vue"

export type TabId = "texts" | "words" | "drills" | "dict"
export const TABS: { id: TabId; icon: string; label: string; root: string }[] = [
  { id: "texts", icon: "📖", label: "Тексты", root: "/" },
  { id: "words", icon: "🧠", label: "Слова", root: "/words" },
  { id: "drills", icon: "🎯", label: "Тренажёры", root: "/drills" },
  { id: "dict", icon: "🔎", label: "Словарь", root: "/dict" },
]

declare module "vue-router" {
  interface RouteMeta { tab: TabId | null }
}

export type TextSub = "read" | "ex" | "voc"

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", name: "texts", component: TextsView, meta: { tab: "texts" } },
    {
      path: "/text/:id/:sub(read|ex|voc)?", name: "text", component: TextView, meta: { tab: "texts" },
      props: r => ({ id: String(r.params.id), sub: (r.params.sub || "read") as TextSub }),
    },
    { path: "/words", name: "words", component: WordsView, meta: { tab: "words" } },
    { path: "/words/lesson", name: "lesson", component: LessonView, meta: { tab: "words" } },
    { path: "/drills", name: "drills", component: DrillsView, meta: { tab: "drills" } },
    { path: "/drills/cheat", name: "cheat", component: CheatView, meta: { tab: "drills" } },
    { path: "/drills/:type", name: "drill", component: DrillRunView, meta: { tab: "drills" }, props: true },
    { path: "/dict", name: "dict", component: DictView, meta: { tab: "dict" } },
    { path: "/settings", name: "settings", component: SettingsView, meta: { tab: null } },
    { path: "/:rest(.*)*", redirect: "/" },
  ],
  scrollBehavior(to, from, saved) {
    if (to.path === from.path) return false // открыли/закрыли шторку
    if (to.name === "text" && (to.params.sub || "read") === "read") return false // читалка сама помнит место
    return saved ?? { top: 0 }
  },
})

/** Последний адрес в каждой вкладке — чтобы при возврате во вкладку всё было как было. */
export const lastInTab = reactive<Record<TabId, string>>({ texts: "/", words: "/words", drills: "/drills", dict: "/dict" })

const withoutSheet = (r: RouteLocationNormalizedLoaded) => {
  const { s: _s, ...query } = r.query
  return { path: r.path, query, hash: r.hash }
}

router.afterEach(to => {
  if (to.meta.tab) lastInTab[to.meta.tab] = router.resolve(withoutSheet(to)).fullPath
})

/** Адрес предыдущего шага истории внутри приложения (или null). */
export const backPath = (): string | null => {
  const b = router.options.history.state.back
  return typeof b === "string" ? b : null
}

/** Если открыта шторка (?s=1), убрать её шаг из истории, прежде чем уходить на другой экран. */
function dropSheetStep(): Promise<void> {
  if (!router.currentRoute.value.query.s) return Promise.resolve()
  return new Promise(resolve => {
    const off = router.afterEach(() => { off(); resolve() })
    router.back()
  })
}

export async function go(to: RouteLocationRaw, opts: { replace?: boolean } = {}): Promise<void> {
  await dropSheetStep()
  await (opts.replace ? router.replace(to) : router.push(to))
}

/** Кнопка «‹ Назад» на экране: шаг назад, если пришли из `parent`, иначе сразу на `parent`. */
export async function goUp(parent: string): Promise<void> {
  await dropSheetStep()
  if (backPath() === parent) router.back()
  else await router.replace(parent)
}

/** Нажатие на вкладку внизу. */
export async function openTab(tab: TabId): Promise<void> {
  const cur = router.currentRoute.value.meta.tab
  const root = TABS.find(t => t.id === tab)!.root
  if (cur === tab) {
    // повторное нажатие на открытую вкладку — к её началу
    if (router.currentRoute.value.path === root) { window.scrollTo({ top: 0, behavior: "smooth" }); return }
    return goUp(root)
  }
  const target = lastInTab[tab]
  // из «Текстов» — новый шаг истории (чтобы «назад» вернул к чтению), между остальными вкладками — замена
  await go(target, { replace: cur !== "texts" })
}

export async function toggleSettings(): Promise<void> {
  if (router.currentRoute.value.name === "settings") {
    if (backPath()) router.back()
    else await router.replace("/")
  } else await go("/settings")
}
