<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue"
import ChoiceBlock from "./ChoiceBlock.vue"
import { markSentence, markWord } from "@/lib/marks"
import { sentenceHtml } from "@/lib/util"
import { useReading } from "@/stores/reading"
import { useUi } from "@/stores/ui"
import type { Choice, Para, Text, TextMeta } from "@/types/content"

/* Читалка: тап по слову — перевод слова, два быстрых тапа (или тап мимо слов) — перевод предложения. */
const props = defineProps<{ text: Text; next: TextMeta | null }>()
const emit = defineEmits<{ toEx: []; next: [id: string] }>()
const reading = useReading()
const ui = useUi()
const root = ref<HTMLElement>()

const html = computed(() => props.text.sents.map(s => sentenceHtml(s.de)))

type Block = { key: string; t: "scene"; h: string } | { key: string; t: "p"; s: number[] } | { key: string; t: "choice"; c: Choice; k?: string }

/* Текст до первого несделанного выбора; ветки выбранных вариантов вставляются на место. */
const view = computed(() => {
  const t = props.text
  const st = reading.read.ch?.[t.id] ?? {}
  const out: Block[] = []
  const walk = (paras: Para[], path: string): boolean => {
    for (let j = 0; j < paras.length; j++) {
      const p = paras[j]!
      if (Array.isArray(p)) { out.push({ key: `${path}.${j}`, t: "p", s: p }); continue }
      const c = t.choices![p.c]!, k = st[c.id]
      out.push({ key: `${path}.${j}c`, t: "choice", c, k })
      if (!k) return true
      const o = c.opts.find(x => x.k === k)
      if (o && o.paras.length && walk(o.paras, `${path}.${j}${k}`)) return true
    }
    return false
  }
  let stopped = false
  for (let si = 0; si < t.scenes.length; si++) {
    const sc = t.scenes[si]!
    out.push({ key: `s${si}`, t: "scene", h: sc.h })
    if (walk(sc.paras, `s${si}`)) { stopped = true; break }
  }
  return { blocks: out, stopped }
})

let lastTap = { t: 0, i: -1 }
function onTap(e: MouseEvent) {
  const target = e.target as HTMLElement
  const s = target.closest<HTMLElement>(".s")
  if (!s) return
  const i = Number(s.dataset.i), now = Date.now()
  if (now - lastTap.t < 380 && lastTap.i === i) { lastTap.t = 0; showSentence(i); return }
  lastTap = { t: now, i }
  const w = target.closest<HTMLElement>(".w")
  if (w) {
    markWord(w)
    ui.openSheet({ kind: "word", textId: props.text.id, i, word: w.textContent ?? "" }, w)
  } else showSentence(i)
}
function showSentence(i: number) {
  ui.openSheet({ kind: "sent", textId: props.text.id, i }, markSentence(i))
}

/* Место чтения запоминается по первому видимому предложению. */
let saveTimer = 0
function onScroll() {
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    const ss = root.value?.querySelectorAll<HTMLElement>(".s")
    if (!ss) return
    for (const s of ss) {
      if (s.getBoundingClientRect().bottom > 120) { reading.read.pos[props.text.id] = Number(s.dataset.i); break }
    }
  }, 400)
}

function findInText(q: string) {
  const sents = props.text.sents, needle = q.toLowerCase()
  let idx = sents.findIndex(s => s.de.toLowerCase().includes(needle))
  if (idx < 0) {
    const parts = needle.split(/\s+/).filter(x => x.length > 2)
    idx = sents.findIndex(s => parts.every(p => s.de.toLowerCase().includes(p)))
  }
  const el = idx >= 0 ? root.value?.querySelector<HTMLElement>(`.s[data-i="${idx}"]`) : null
  if (!el) { ui.toast("Не нашлось 🙈"); return }
  setTimeout(() => {
    el.scrollIntoView({ block: "center", behavior: "smooth" })
    el.classList.add("flash")
    setTimeout(() => el.classList.remove("flash"), 2400)
  }, 60)
}

onMounted(async () => {
  window.addEventListener("scroll", onScroll, { passive: true })
  await nextTick()
  if (ui.pendingFind) {
    const q = ui.pendingFind
    ui.pendingFind = null
    findInText(q)
    return
  }
  const pos = reading.read.pos[props.text.id]
  const el = pos ? root.value?.querySelector<HTMLElement>(`.s[data-i="${pos}"]`) : null
  if (el) { el.scrollIntoView({ block: "start" }); window.scrollBy(0, -120) }
  else window.scrollTo(0, 0)
})
onBeforeUnmount(() => {
  window.removeEventListener("scroll", onScroll)
  clearTimeout(saveTimer)
})
</script>

<template>
  <div id="reader" ref="root" class="reader" @click="onTap">
    <template v-for="b in view.blocks" :key="b.key">
      <h3 v-if="b.t === 'scene'" class="scene">{{ b.h }}</h3>
      <p v-else-if="b.t === 'p'">
        <template v-for="(i, n) in b.s" :key="i">{{ n ? " " : "" }}<span class="s" :data-i="i" v-html="html[i]"></span></template>
      </p>
      <ChoiceBlock v-else :text="text" :choice="b.c" :chosen="b.k" />
    </template>
    <p v-if="!view.stopped" class="hint">Ende der Folge {{ text.num }} 💕</p>
  </div>
  <div v-if="!view.stopped" class="row" style="justify-content: center; margin: 14px 0">
    <button v-if="text.ex?.length" class="btn ghost" @click="emit('toEx')">✏️ К заданиям</button>
    <button v-if="next" class="btn" @click="emit('next', next.id)">Folge {{ next.num }} →</button>
  </div>
</template>
