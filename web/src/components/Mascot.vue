<script setup lang="ts">
import { computed } from "vue"
import { mascotSvg } from "@/lib/themes"
import { useSettings } from "@/stores/settings"

/* Зверёк текущей темы (или заданный явно — для плиток тем). */
const props = defineProps<{ type?: string; acc?: string }>()
const settings = useSettings()
const svg = computed(() => mascotSvg(props.type ?? settings.theme.m, props.type ? props.acc : settings.theme.acc))
</script>

<template>
  <span class="mz" v-html="svg"></span>
</template>
