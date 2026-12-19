<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue"
import DeWord from "@/components/DeWord.vue"
import Mascot from "@/components/Mascot.vue"
import UmlautKeys from "@/components/UmlautKeys.vue"
import { goUp } from "@/router"
import { CAN_SPEAK, speak } from "@/lib/speech"
import { pick } from "@/lib/util"
import { POS, srcTag, useVocab, type Rate } from "@/stores/vocab"

/* Урок: карточка → ответ → «Не помню / С трудом / Помню». */
const voc = useVocab()
if (!voc.ss) void goUp("/words")

const S = computed(() => voc.ss)
const c = computed(() => S.value?.cur ?? null)
const back = computed(() => S.value?.phase === "back")
const isRu = computed(() => S.value?.mode === "ru")
const typing = computed(() => isRu.value && voc.vset.typing && c.value?.p !== "p")
const pct = computed(() => (S.value ? Math.round((100 * Math.min(S.value.done, S.value.limit)) / S.value.limit) + "%" : "0%"))
const verdict = computed(() => {
  const k = S.value?.res?.kind
  if (!k) return null
  return { cls: k === "ok" ? "ok" : k === "half" ? "half" : "bad", ok: k === "ok", half: k === "half" }
})
const forms = computed(() => {
  const x = c.value
  if (!x) return ""
  return x.f ? x.f + (x.pl ? " · мн. " + x.pl : "") : x.pl ? "мн. " + x.pl : ""
})
const cheer = ref(pick(["Gut gemacht!", "Super!", "Toll!", "Wunderbar!"]))

const answer = ref("")
const ans = ref<HTMLInputElement>()
/* На компьютере сразу ставим курсор в поле ответа. */
watch(() => [S.value?.step, S.value?.phase, S.value?.syn], async () => {
  answer.value = ""
  await nextTick()
  if (ans.value && !("ontouchstart" in window)) ans.value.focus()
}, { immediate: true })

const check = () => voc.revealCard(answer.value)
function rate(r: Rate) {
  voc.answerCard(r)
  window.scrollTo(0, 0)
}
function quit() {
  voc.endSession()
  void goUp("/words")
}
function again() {
  cheer.value = pick(["Gut gemacht!", "Super!", "Toll!", "Wunderbar!"])
  voc.startSession()
}
</script>

<template>
  <template v-if="S && S.finished">
    <div class="card end">
      <Mascot />
      <h2 style="margin: 6px 0">{{ cheer }} 💖</h2>
      <p>Новых слов: <b>{{ S.stats.nw }}</b> · повторено: <b>{{ S.stats.rev }}</b><template v-if="S.stats.no"> · забыто: <b>{{ S.stats.no }}</b></template></p>
      <div class="row" style="justify-content: center">
        <button class="btn" @click="again">Ещё урок</button>
        <button class="btn ghost" @click="quit">Готово</button>
      </div>
    </div>
  </template>

  <template v-else-if="S && c">
    <div class="prog">
      <button class="back" aria-label="Закончить урок" @click="quit">✕</button>
      <div class="bar"><i :style="{ width: pct }"></i></div>
      <span>{{ S.done }}/{{ S.limit }}</span>
    </div>
    <div class="tcard">
      <div class="tags">
        <span v-if="voc.isNew(c) && !S.retry" class="chip acc">✨ новое</span>
        <span class="chip">{{ srcTag(c) }}</span>
        <span class="chip">{{ POS[c.p] || "" }}</span>
        <span v-if="S.retry" class="chip">ещё раз</span>
      </div>

      <template v-if="!isRu">
        <div class="prompt de"><DeWord :de="c.de" /></div>
        <div v-if="c.f && !back" class="forms">{{ c.f }}</div>
      </template>
      <template v-else>
        <div class="prompt">{{ c.ru }}</div>
        <div v-if="S.syn" class="hintline">«{{ S.syn.de }}» тоже так переводится — а здесь другое слово.</div>
      </template>

      <template v-if="!back">
        <div v-if="typing" class="entry">
          <input ref="ans" v-model="answer" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="по-немецки…" enterkeyhint="done" @keydown.enter.prevent="check" />
          <UmlautKeys />
          <div class="row">
            <button class="btn" style="flex: 1" @click="check">Проверить</button>
            <button class="btn ghost" @click="voc.dunno()">Не знаю</button>
          </div>
        </div>
        <div v-else class="entry"><button class="btn" @click="voc.revealCard(null)">Показать ответ</button></div>
      </template>

      <template v-else>
        <div class="ans">
          <div v-if="verdict" class="verdict" :class="verdict.cls">
            <template v-if="verdict.ok">Верно! 💖</template>
            <template v-else-if="verdict.half">Почти: проверь артикль</template>
            <template v-else>Ты написала: <s>{{ S.typed }}</s></template>
          </div>
          <div v-if="isRu" class="big"><DeWord :de="c.de" /></div>
          <div v-else class="ruback" style="font-size: 1.25rem; font-weight: 800">{{ c.ru }}</div>
          <div v-if="forms" class="forms">{{ forms }}</div>
          <div v-if="c.ex" class="exs">{{ c.ex }}</div>
          <div v-if="CAN_SPEAK"><button class="btn sm ghost" @click="speak(c.de)">🔊</button></div>
        </div>
        <div class="rate">
          <button class="no" @click="rate('no')">Не помню</button>
          <button class="mid" @click="rate('mid')">С трудом</button>
          <button class="yes" @click="rate('yes')">Помню</button>
        </div>
      </template>
    </div>
  </template>
</template>
