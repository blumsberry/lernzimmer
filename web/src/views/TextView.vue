<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue"
import ExercisesPanel from "@/components/ExercisesPanel.vue"
import TextReader from "@/components/TextReader.vue"
import TextWords from "@/components/TextWords.vue"
import { loadText, sibling, textMeta } from "@/lib/content"
import { go, goUp, type TextSub } from "@/router"
import { useReading } from "@/stores/reading"
import type { Text } from "@/types/content"

const props = defineProps<{ id: string; sub: TextSub }>()
const reading = useReading()
const text = shallowRef<Text | null>(null)
const missing = ref(false)
const meta = computed(() => textMeta(props.id))
const prev = computed(() => (meta.value ? sibling(meta.value, -1) : null))
const next = computed(() => (meta.value ? sibling(meta.value, 1) : null))

async function load(id: string) {
  missing.value = false
  const t = await loadText(id)
  if (id !== props.id) return
  text.value = t
  if (t) reading.opened(id)
  else missing.value = true
}
watch(() => props.id, load, { immediate: true })
const retry = () => load(props.id)

/* Вкладки «Текст / Задания / Слова» не копят историю: «назад» из них ведёт к списку. */
function setSub(sub: TextSub) {
  void go(sub === "read" ? `/text/${props.id}` : `/text/${props.id}/${sub}`, { replace: true })
  if (sub !== "read") window.scrollTo(0, 0)
}
/* Соседняя глава тоже заменяет текущую в истории. */
const openSibling = (id: string) => go(`/text/${id}`, { replace: true })
</script>

<template>
  <button class="back" @click="goUp('/')">‹ Все тексты</button>
  <div v-if="!meta" class="card empty"><p>Такого текста нет 🙈</p></div>
  <div v-else-if="missing" class="card empty">
    <p>Не получилось загрузить главу 🙈</p>
    <p class="small muted">Похоже, нет интернета, а эта глава ещё не сохранена на устройстве.</p>
    <button class="btn ghost" @click="retry">Попробовать ещё раз</button>
  </div>
  <template v-else-if="meta">
    <div class="seg">
      <button :class="{ on: sub === 'read' }" @click="setSub('read')">📖 Текст</button>
      <button v-if="!meta.noex" :class="{ on: sub === 'ex' }" @click="setSub('ex')">✏️ Задания</button>
      <button :class="{ on: sub === 'voc' }" @click="setSub('voc')">🌼 Слова</button>
    </div>
    <div class="titlebox"><div class="ser">{{ meta.series }}</div><div class="tt">{{ meta.title }}</div></div>
    <div v-if="prev || next" class="chnav">
      <button v-if="prev" class="btn sm ghost" @click="openSibling(prev.id)">‹ Folge {{ prev.num }}</button><span v-else></span>
      <button v-if="next" class="btn sm ghost" @click="openSibling(next.id)">Folge {{ next.num }} ›</button><span v-else></span>
    </div>
    <div v-if="!missing && (!text || text.id !== id)" class="loading">Загружаю… 📖</div>
    <template v-else-if="text && text.id === id">
      <TextReader v-if="sub === 'read'" :key="text.id" :text="text" :next="next" @to-ex="setSub('ex')" @next="openSibling" />
      <ExercisesPanel v-else-if="sub === 'ex'" :text="text" @to-read="setSub('read')" />
      <TextWords v-else :text="text" />
    </template>
  </template>
</template>
