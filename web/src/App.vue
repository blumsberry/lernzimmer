<script setup lang="ts">
import { onMounted, watch } from "vue"
import { useRoute, useRouter } from "vue-router"
import AppSheet from "@/components/AppSheet.vue"
import TabBar from "@/components/TabBar.vue"
import TopBar from "@/components/TopBar.vue"
import { decodeBackup, restore } from "@/lib/backup"
import { applyUpdate, initPWA, updateReady } from "@/lib/pwa"
import { prefetchAll } from "@/lib/content"
import { STORAGE_OK } from "@/lib/storage"
import { linkKey, startSync } from "@/lib/sync"
import { useDrills } from "@/stores/drills"
import { useSettings } from "@/stores/settings"
import { useUi } from "@/stores/ui"
import { useVocab } from "@/stores/vocab"

const ui = useUi()
const route = useRoute()
const router = useRouter()
const settings = useSettings()
const voc = useVocab()
const drills = useDrills()

settings.chooseTheme()

/* Шторка живёт, пока в адресе есть ?s=1. Если шаг со шторкой пустой (перезагрузка) — убираем его. */
watch(() => route.query.s, s => {
  ui.syncSheet(!!s)
  if (s && !ui.sheet) {
    const { s: _s, ...query } = route.query
    void router.replace({ path: route.path, query, hash: route.hash })
  }
}, { immediate: true })

onMounted(() => {
  if (!STORAGE_OK) setTimeout(() => ui.toast("⚠️ Прогресс не сохраняется — открой приложение в Chrome", 4000), 800)
  void importFromLink().then(linkFromHash).finally(startSync)
  // ссылку могут вставить в адресную строку уже открытого приложения — тогда страница не перезагружается
  window.addEventListener("hashchange", () => void importFromLink().then(linkFromHash))
  prefetchAll()
  initPWA(() => route.name !== "text" && !(route.name === "lesson" && voc.ss && !voc.ss.finished) && !(route.name === "drill" && drills.q && !drills.q.finished))
})

/* Подключение устройства к облачному прогрессу ссылкой: …/#key=<личный ключ> */
async function linkFromHash() {
  const h = location.hash
  if (!h.startsWith("#key=")) return
  await router.isReady()
  await router.replace({ path: route.path, query: route.query, hash: "" })
  if (!confirm("Подключить это устройство к твоему прогрессу? То, что уже сделано здесь, объединится с прогрессом из облака.")) return
  ui.toast(await linkKey(decodeURIComponent(h.slice(5))) ? "Устройство подключено ☁️" : "Ключ не подошёл 🙈", 2500)
}

/* Перенос прогресса ссылкой: …/#import=<код копии> */
async function importFromLink() {
  const h = location.hash
  if (!h.startsWith("#import=")) return
  await router.isReady()
  await router.replace({ path: route.path, query: route.query, hash: "" })
  try {
    const o = decodeBackup(decodeURIComponent(h.slice(8)))
    if (confirm("Загрузить прогресс из копии? То, что уже есть в этом приложении, заменится.")) {
      restore(o)
      ui.toast("Прогресс загружен 💖")
    }
  } catch {
    ui.toast("Код копии не подошёл 🙈")
  }
}
</script>

<template>
  <TopBar />
  <main>
    <RouterView />
  </main>
  <TabBar />
  <AppSheet />
  <div class="toast" :class="{ on: ui.toastOn }">{{ ui.toastMsg }}</div>
  <div v-if="ui.confettiPieces.length" class="confetti">
    <span v-for="p in ui.confettiPieces" :key="p.id" :style="{ left: p.left + 'vw', animationDelay: p.delay + 's' }">{{ p.em }}</span>
  </div>
  <div v-if="updateReady" class="upd">
    <span>✨ Новая версия готова</span>
    <button class="btn sm" @click="applyUpdate">Обновить</button>
  </div>
</template>
