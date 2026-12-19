<script setup lang="ts">
import { computed } from "vue"
import Mascot from "@/components/Mascot.vue"
import { textMeta, textsBySeries } from "@/lib/content"
import { greet, plural } from "@/lib/util"
import { useReading } from "@/stores/reading"

const reading = useReading()
const series = textsBySeries()
const last = computed(() => (reading.read.last ? textMeta(reading.read.last.id) : undefined))
const shortTitle = (t: string) => t.replace(/^Folge \d+:\s*/, "")
const pct = (d: number, n: number) => Math.round((100 * d) / n) + "%"
</script>

<template>
  <div class="card soft row" style="gap: 12px; flex-wrap: nowrap">
    <div style="width: 64px; flex: none"><Mascot /></div>
    <div>
      <b>{{ greet() }}</b>
      <div class="small muted">Тапни по слову — перевод слова. Два быстрых тапа — перевод всего предложения.</div>
    </div>
  </div>

  <RouterLink v-if="last" class="card link" :to="`/text/${last.id}`">
    <div class="small muted" style="font-weight: 800">📌 ПРОДОЛЖИТЬ ЧТЕНИЕ</div>
    <div class="ep" style="margin-top: 6px">
      <div class="num">{{ last.num }}</div>
      <div><div class="t">{{ last.title }}</div><div class="sub">{{ last.series }}</div></div>
    </div>
  </RouterLink>

  <template v-for="[name, list] in series" :key="name">
    <h2>✿ {{ name }}</h2>
    <RouterLink v-for="t in list" :key="t.id" class="card link" :to="`/text/${t.id}`">
      <div class="ep">
        <div class="num">{{ t.num }}</div>
        <div style="flex: 1; min-width: 0">
          <div class="t">{{ shortTitle(t.title) }}</div>
          <div class="sub">
            Folge {{ t.num }} · {{ t.n }} {{ plural(t.n, "предложение", "предложения", "предложений") }}<template v-if="reading.read.seen[t.id]"> · 👀 открыт</template>
          </div>
          <template v-if="t.exN">
            <div class="bar"><i :style="{ width: pct(reading.doneCount(t.id, t.exN), t.exN) }"></i></div>
            <div class="sub">Упражнения: {{ reading.doneCount(t.id, t.exN) }} из {{ t.exN }}</div>
          </template>
        </div>
      </div>
    </RouterLink>
  </template>
  <p class="small muted" style="text-align: center; margin-top: 18px">Новые выпуски появятся в следующих версиях приложения 🌷</p>
</template>
