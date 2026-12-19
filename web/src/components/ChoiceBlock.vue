<script setup lang="ts">
import { computed } from "vue"
import { copyText } from "@/lib/util"
import { useReading } from "@/stores/reading"
import { useUi } from "@/stores/ui"
import type { Choice, Text } from "@/types/content"

/* Выбор в интерактивной истории: варианты, сделанный выбор или строчка-код для следующей главы. */
const props = defineProps<{ text: Text; choice: Choice; chosen?: string }>()
const reading = useReading()
const ui = useUi()
const opt = computed(() => props.choice.opts.find(o => o.k === props.chosen))
const code = computed(() => reading.choiceCode(props.text))

function choose(k: string) {
  reading.choose(props.text.id, props.choice.id, k)
  if (props.choice.final) ui.confetti()
}
const unchoose = () => reading.unchoose(props.text.id, props.choice.id)
async function copy() {
  if (await copyText(code.value)) ui.toast("Скопировано 💌")
  else window.prompt("Скопируй строчку:", code.value)
}
</script>

<template>
  <div v-if="!chosen" class="choice">
    <div class="cq">✦ {{ choice.q }}</div>
    <button v-for="o in choice.opts" :key="o.k" class="copt" @click="choose(o.k)">{{ o.de }}</button>
    <details>
      <summary>перевод</summary>
      <div v-if="choice.qru">{{ choice.qru }}</div>
      <div v-for="o in choice.opts" :key="o.k">• {{ o.ru }}</div>
    </details>
    <p v-if="choice.final" class="small muted" style="margin: 8px 0 0">От этого выбора зависит, как пойдёт следующая глава.</p>
  </div>
  <div v-else-if="!choice.final" class="chosen">
    <span>✦ {{ opt?.de ?? "?" }}</span>
    <button aria-label="выбрать иначе" @click="unchoose">↺</button>
  </div>
  <div v-else class="choice">
    <div class="cq">✦ {{ opt?.de ?? "?" }}</div>
    <p style="margin: 4px 0">Следующую главу Claude напишет по твоему выбору. Когда захочешь продолжение, отправь ему эту строчку:</p>
    <div class="code">{{ code }}</div>
    <div class="row" style="justify-content: center">
      <button class="btn sm" @click="copy">📋 Скопировать</button>
      <button class="btn sm ghost" @click="unchoose">↺ Передумать</button>
    </div>
  </div>
</template>
