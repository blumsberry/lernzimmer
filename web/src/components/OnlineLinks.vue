<script setup lang="ts">
import { computed } from "vue"
import { onlineLinks } from "@/lib/util"

const props = defineProps<{ q: string }>()
const links = computed(() => onlineLinks(props.q))
</script>

<template>
  <div class="links">🌐 <a v-for="l in links" :key="l.name" :href="l.url" target="_blank" rel="noopener">{{ l.name }}</a></div>
</template>
