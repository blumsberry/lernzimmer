<script setup lang="ts">
import { computed } from "vue"
import { gapParts } from "@/lib/util"

/* Текст задания, где ___ показывается как линия-пропуск. */
const props = defineProps<{ q: string }>()
const parts = computed(() => gapParts(props.q))
</script>

<template>
  <template v-for="(p, i) in parts" :key="i"><span v-if="i" class="gap"></span>{{ p }}</template>
</template>
