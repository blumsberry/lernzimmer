<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import DeWord from "./DeWord.vue"
import OnlineLinks from "./OnlineLinks.vue"
import { cachedText, glossIdx, GLOSS } from "@/lib/content"
import { clearMarks, markSentence } from "@/lib/marks"
import { CAN_SPEAK, speak } from "@/lib/speech"
import { cleanLemma } from "@/lib/util"
import { useUi } from "@/stores/ui"
import { useVocab } from "@/stores/vocab"
import type { Pair } from "@/types/content"

/* Нижняя шторка: перевод слова, предложения или карточка из словаря. */
const ui = useUi()
const voc = useVocab()
const inner = ref<HTMLElement>()

const data = computed(() => ui.sheet)
const text = computed(() => (data.value && data.value.kind !== "dict" ? cachedText(data.value.textId) : undefined))
const sent = computed(() => (data.value && data.value.kind !== "dict" ? text.value?.sents[data.value.i] : undefined))

function phrasesFor(word?: string): Pair[] {
  const ph = sent.value?.ph
  if (!ph) return []
  const lw = word?.toLowerCase()
  return ph.filter(([de]) => !lw || de.toLowerCase().split(/[\s…]+/).includes(lw))
}

const word = computed(() => {
  const d = data.value
  if (d?.kind !== "word") return null
  const gi = glossIdx(d.word)
  const e = gi >= 0 ? GLOSS().e[gi]! : null
  const head = e ? e[0] : d.word
  return {
    w: d.word, gi, e, head,
    ru: e ? e[1] : "нет в словарике — загляни в онлайн-словарь",
    lemmaLine: e && head.toLowerCase() !== d.word.toLowerCase() ? head : "",
    phs: phrasesFor(d.word),
    link: e ? cleanLemma(head).replace(/^(der|die|das|sich) /, "") : d.word,
  }
})
const wordAdded = computed(() => !!word.value && (voc.hasWord(cleanLemma(word.value.head)) || voc.hasWord(word.value.head)))

function addGloss() {
  const w = word.value, t = text.value, s = sent.value
  if (!w?.e || !t || !s) return
  if (voc.addWord({ de: cleanLemma(w.e[0]), ru: w.e[1], ex: s.de, src: t.series + " " + t.num })) ui.toast("Добавлено в «Мои слова» ⭐")
}
function showSentence() {
  const d = data.value
  if (d?.kind !== "word") return
  ui.openSheet({ kind: "sent", textId: d.textId, i: d.i }, markSentence(d.i))
}
const dictItem = computed(() => (data.value?.kind === "dict" ? data.value.item : null))
const dictAdded = computed(() => !!dictItem.value && voc.hasWord(dictItem.value.de))
function addDict() {
  const it = dictItem.value
  if (it && voc.addWord({ de: it.de, ru: it.ru, ex: it.ex || "", f: it.f || "", src: "словарь" })) ui.toast("Добавлено ⭐")
}

/* Отступ снизу под шторку и прокрутка, чтобы выделенное было видно над ней. */
watch(data, async d => {
  if (!d) {
    clearMarks()
    document.body.style.paddingBottom = ""
    return
  }
  await nextTick()
  const box = inner.value
  if (!box) return
  box.scrollTop = 0
  const sh = box.offsetHeight + 16
  document.body.style.paddingBottom = sh + 20 + "px"
  const el = ui.anchor
  if (el && document.contains(el)) {
    const r = el.getBoundingClientRect(), lim = window.innerHeight - sh - 24
    if (r.bottom > lim) window.scrollBy({ top: r.bottom - lim + 12, behavior: "smooth" })
    else if (r.top < 80) window.scrollBy({ top: r.top - 100, behavior: "smooth" })
  }
})

/* Тап мимо шторки закрывает её (кроме текста, кнопок и результатов словаря). */
function outside(e: MouseEvent) {
  if (!ui.sheet) return
  const t = e.target as HTMLElement | null
  if (!t || t.closest(".sheet, #reader, .res, button, a, input, label, summary, textarea")) return
  ui.closeSheet()
}
onMounted(() => document.addEventListener("click", outside))
onBeforeUnmount(() => document.removeEventListener("click", outside))
</script>

<template>
  <div class="sheet" :class="{ on: !!data }">
    <div ref="inner" class="in">
      <template v-if="word">
        <button class="x" aria-label="Закрыть" @click="ui.closeSheet()">✕</button>
        <div class="wd">{{ word.w }}</div>
        <div v-if="word.lemmaLine" class="lm">→ {{ word.lemmaLine }}</div>
        <div class="ru">{{ word.ru }}</div>
        <div v-for="[de, ru] in word.phs" :key="de" class="ph">🧩 <b>{{ de }}</b> — {{ ru }}</div>
        <div class="acts">
          <button v-if="CAN_SPEAK" class="btn sm ghost" @click="speak(word.w)">🔊</button>
          <button class="btn sm ghost" @click="showSentence">💬 Всё предложение</button>
          <button v-if="word.e" class="btn sm" :class="{ ghost: wordAdded }" @click="addGloss">{{ wordAdded ? "⭐ Уже в словах" : "⭐ В мои слова" }}</button>
        </div>
        <OnlineLinks :q="word.link" />
      </template>

      <template v-else-if="data?.kind === 'sent' && sent">
        <button class="x" aria-label="Закрыть" @click="ui.closeSheet()">✕</button>
        <div class="de">{{ sent.de }}</div>
        <div class="ru">{{ sent.ru }}</div>
        <div v-for="[de, ru] in sent.ph ?? []" :key="de" class="ph">🧩 <b>{{ de }}</b> — {{ ru }}</div>
        <div v-if="CAN_SPEAK" class="acts"><button class="btn sm ghost" @click="speak(sent.de)">🔊 Прослушать</button></div>
      </template>

      <template v-else-if="dictItem">
        <button class="x" aria-label="Закрыть" @click="ui.closeSheet()">✕</button>
        <div class="small muted" style="font-weight: 800; text-transform: uppercase">{{ dictItem.src }}</div>
        <div class="wd"><DeWord :de="dictItem.de" /></div>
        <div v-if="dictItem.f" class="forms">{{ dictItem.f }}</div>
        <div class="ru">{{ dictItem.ru }}</div>
        <div v-if="dictItem.ex" class="ph exs">{{ dictItem.ex }}</div>
        <div class="acts">
          <button v-if="CAN_SPEAK" class="btn sm ghost" @click="speak(dictItem.de)">🔊</button>
          <button class="btn sm" :class="{ ghost: dictAdded }" @click="addDict">{{ dictAdded ? "⭐ Уже в словах" : "⭐ В мои слова" }}</button>
        </div>
        <OnlineLinks :q="dictItem.de" />
      </template>
    </div>
  </div>
</template>
