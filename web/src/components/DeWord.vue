<script setup lang="ts">
import { computed } from "vue"
import { splitArticle } from "@/lib/util"

/* Немецкое слово с артиклем, покрашенным по роду. */
const props = defineProps<{ de: string }>()
const parts = computed(() => splitArticle(props.de))
</script>

<template>
  <template v-if="parts.art"><span :class="'g-' + parts.art">{{ parts.art }}</span> {{ parts.rest }}</template>
  <template v-else>{{ de }}</template>
</template>
