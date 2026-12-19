<script setup lang="ts">
import { computed } from "vue"
import { useDrills } from "@/stores/drills"
import { useVocab, type DrillType } from "@/stores/vocab"

const dr = useDrills()
const voc = useVocab()
const tiles = computed(() => (Object.entries(dr.DRILL) as [DrillType, (typeof dr.DRILL)[DrillType]][]).map(([t, d]) => {
  const pool = d.pool(), rec = voc.drills[t] || {}
  const ok = pool.filter(it => (rec[dr.keyOf(t, it)] || [0])[0]! >= 2).length
  return { t, d, ok, total: pool.length, pct: Math.round((100 * ok) / Math.max(1, pool.length)) + "%" }
}))
</script>

<template>
  <h2>🎯 Тренажёры</h2>
  <div class="tiles">
    <div v-for="x in tiles" :key="x.t" class="card tile">
      <div class="em">{{ x.d.em }}</div>
      <div style="flex: 1; min-width: 0">
        <div class="t">{{ x.d.name }}</div>
        <div class="d">{{ x.d.what }}</div>
        <div class="bar"><i :style="{ width: x.pct }"></i></div>
        <div class="d">уверенно: {{ x.ok }} из {{ x.total }}</div>
      </div>
      <RouterLink v-if="x.total" class="btn sm" :to="`/drills/${x.t}`" :aria-label="x.d.name" @click="dr.startDrill(x.t)">▶</RouterLink>
      <button v-else class="btn sm" disabled>▶</button>
    </div>
    <RouterLink class="card tile" style="width: 100%; text-align: left" to="/drills/cheat">
      <div class="em">📋</div>
      <div><div class="t">Шпаргалка: падежи после предлогов</div><div class="d">Akkusativ, Dativ и предлоги с двумя падежами</div></div>
    </RouterLink>
  </div>
</template>
