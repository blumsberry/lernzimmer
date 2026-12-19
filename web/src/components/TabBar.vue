<script setup lang="ts">
import { useRoute } from "vue-router"
import { openTab, TABS } from "@/router"

const route = useRoute()
</script>

<template>
  <nav class="tabs">
    <button v-for="t in TABS" :key="t.id" :class="{ on: route.meta.tab === t.id }" @click="openTab(t.id)">
      <span class="ic">{{ t.icon }}</span>{{ t.label }}
    </button>
  </nav>
</template>
