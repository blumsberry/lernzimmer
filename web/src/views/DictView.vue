<script lang="ts">
import { ref } from "vue"
/* Запрос сохраняется, пока приложение открыто (как в старой версии). */
const query = ref("")
</script>

<script setup lang="ts">
import { computed } from "vue"
import Mascot from "@/components/Mascot.vue"
import OnlineLinks from "@/components/OnlineLinks.vue"
import { searchDict } from "@/lib/dictionary"
import { useDrills } from "@/stores/drills"
import { useUi } from "@/stores/ui"
import { useVocab } from "@/stores/vocab"

const voc = useVocab()
const dr = useDrills()
const ui = useUi()
const results = computed(() => searchDict(query.value, voc.BASE, dr.VERBS, voc.custom))
</script>

<template>
  <h2>🔎 Словарь</h2>
  <div class="search">
    <input v-model="query" type="search" placeholder="Wort / слово…" autocomplete="off" autocapitalize="off" spellcheck="false" />
  </div>
  <div v-if="!query.trim()" class="empty">
    <Mascot />
    <p class="muted">Напиши слово по-немецки или по-русски.<br />Можно без умлаутов: <b>ae</b>, <b>oe</b>, <b>ue</b>.</p>
  </div>
  <div v-else-if="!results.length" class="empty">
    <Mascot />
    <p class="muted">В словариках приложения этого нет.</p>
    <OnlineLinks :q="query.trim()" />
  </div>
  <template v-else>
    <div class="card">
      <div v-for="(it, i) in results" :key="i" class="res" @click="ui.openSheet({ kind: 'dict', item: it })">
        <div class="src">{{ it.src }}</div>
        <div class="de">{{ it.de }}</div>
        <div class="ru">{{ it.ru }}</div>
      </div>
    </div>
    <OnlineLinks :q="query.trim()" />
  </template>
</template>
