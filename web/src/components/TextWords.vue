<script setup lang="ts">
import Mascot from "./Mascot.vue"
import { cleanHead, wlFormsOf } from "@/lib/util"
import { useUi } from "@/stores/ui"
import { useVocab } from "@/stores/vocab"
import type { Text } from "@/types/content"

/* Списки слов к главе: ⭐ добавляет слово в тренажёр. */
const props = defineProps<{ text: Text }>()
const voc = useVocab()
const ui = useUi()
const src = () => props.text.series + " " + props.text.num

function add(de: string, ru: string) {
  voc.addWord({ de: cleanHead(de), ru, f: wlFormsOf(de), src: src() })
  ui.toast("Добавлено ⭐")
}
function addAll(items: [string, string][]) {
  let n = 0
  for (const [de, ru] of items) {
    if (!voc.hasWord(cleanHead(de))) { voc.addWord({ de: cleanHead(de), ru, f: wlFormsOf(de), src: src() }); n++ }
  }
  ui.toast(n ? `Добавлено слов: ${n} ⭐` : "Все слова уже в тренажёре")
}
</script>

<template>
  <template v-if="text.words?.length">
    <div v-for="(wl, wi) in text.words" :key="wi" class="card">
      <h3>🌼 {{ wl.t }}</h3>
      <div class="row" style="margin-bottom: 6px"><button class="btn sm" @click="addAll(wl.items)">⭐ Всё в мои слова</button></div>
      <ul class="wl">
        <li v-for="([de, ru], ii) in wl.items" :key="ii">
          <span class="de">{{ de }}<span class="ru">{{ ru }}</span></span>
          <button class="star" :class="{ on: voc.hasWord(cleanHead(de)) }" @click="add(de, ru)">⭐</button>
        </li>
      </ul>
    </div>
  </template>
  <div v-else class="empty">
    <Mascot />
    <p>Здесь пока нет списка слов.</p>
    <p class="small muted">Тапай по словам в тексте и жми ⭐ — они попадут в «Мои слова».</p>
  </div>
</template>
