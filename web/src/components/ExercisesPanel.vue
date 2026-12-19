<script setup lang="ts">
import { reactive } from "vue"
import GapText from "./GapText.vue"
import { pick } from "@/lib/util"
import { useReading } from "@/stores/reading"
import { useUi } from "@/stores/ui"
import type { Text } from "@/types/content"

/* Задания к главе: тап по пункту открывает ответ, 💗 отмечает упражнение сделанным. */
const props = defineProps<{ text: Text }>()
const emit = defineEmits<{ toRead: [] }>()
const reading = useReading()
const ui = useUi()
const open = reactive(new Set<string>())

const done = (ei: number) => !!reading.read.done[props.text.id]?.[ei]
function toggleDone(ei: number) {
  const d = reading.exDone(props.text.id)
  d[ei] = !d[ei]
  if (d[ei]) ui.toast(pick(["Ура! 💗", "Gut gemacht! ✨", "Отлично! 🌸"]))
}
const toggle = (key: string) => (open.has(key) ? open.delete(key) : open.add(key))
const allOpen = (ei: number) => props.text.ex![ei]!.items.every((_, ii) => open.has(`${ei}-${ii}`))
function toggleAll(ei: number) {
  const show = !allOpen(ei)
  props.text.ex![ei]!.items.forEach((_, ii) => (show ? open.add(`${ei}-${ii}`) : open.delete(`${ei}-${ii}`)))
}
function find(q: string) {
  ui.pendingFind = q
  emit("toRead")
}
</script>

<template>
  <div v-if="text.noex" class="card" style="text-align: center; margin-top: 14px">
    <div style="font-size: 2rem">📖</div>
    <p>В этой истории упражнений нет — только чтение.</p>
    <button class="btn ghost" @click="emit('toRead')">📖 К тексту</button>
  </div>
  <div v-else-if="!text.ex?.length" class="card" style="text-align: center; margin-top: 14px">
    <div style="font-size: 2rem">🌱</div>
    <p>Упражнения к этому выпуску ещё не готовы — появятся в одном из следующих обновлений.</p>
    <p class="small muted">А пока можно читать текст и собирать слова 🌼</p>
    <button class="btn ghost" @click="emit('toRead')">📖 К тексту</button>
  </div>
  <template v-else>
    <p class="small muted" style="text-align: center">Тапни по заданию, чтобы увидеть ответ. 💗 — отметить упражнение сделанным.</p>
    <div v-for="(ex, ei) in text.ex" :key="ei" class="card ex">
      <h3><span class="t">{{ ex.t }}</span><button class="heart" :class="{ on: done(ei) }" @click="toggleDone(ei)">💗</button></h3>
      <div v-if="ex.note" class="note">{{ ex.note }}</div>
      <div v-for="tp in ex.topics ?? []" :key="tp" class="topic">📝 {{ tp }}</div>
      <div v-if="ex.box" class="box">🧺 {{ ex.box }}</div>
      <div v-if="ex.items.some(it => it.a)" class="row" style="margin: 4px 0 6px">
        <button class="btn sm ghost" @click="toggleAll(ei)">{{ allOpen(ei) ? "🙈 Скрыть ответы" : "👀 Показать все ответы" }}</button>
      </div>
      <div v-for="(it, ii) in ex.items" :key="ii" class="it" :class="{ open: open.has(`${ei}-${ii}`) }" @click="toggle(`${ei}-${ii}`)">
        <div class="q"><span class="n">{{ it.n }}</span><span><GapText :q="it.q" /></span><span v-if="it.a" class="peek">ответ ▾</span></div>
        <div v-if="it.a" class="a">{{ it.a }} <button v-if="it.f" class="btn sm ghost find" @click.stop="find(it.f)">📍 в тексте</button></div>
      </div>
    </div>
  </template>
</template>
