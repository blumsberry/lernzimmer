<script setup lang="ts">
import { ref } from "vue"
import Mascot from "./Mascot.vue"
import { PHRASES } from "@/lib/themes"
import { pick } from "@/lib/util"
import { toggleSettings } from "@/router"
import { useSettings } from "@/stores/settings"

const settings = useSettings()
const boing = ref(false)
const bubble = ref("")
const bubbleOn = ref(false)
let bubbleTimer = 0

/* Тап по зверьку — фраза, два быстрых тапа — другая тема. */
function poke() {
  boing.value = false
  requestAnimationFrame(() => (boing.value = true))
  bubble.value = pick(PHRASES)
  bubbleOn.value = true
  clearTimeout(bubbleTimer)
  bubbleTimer = window.setTimeout(() => (bubbleOn.value = false), 1900)
}
</script>

<template>
  <header class="top">
    <button aria-label="Талисман" @click="poke" @dblclick="settings.shuffleTheme()">
      <Mascot class="mascot" :class="{ boing }" />
    </button>
    <h1>Lernzimmer<small>{{ settings.theme.name }}</small></h1>
    <div class="sp"></div>
    <button class="iconbtn" aria-label="Настройки" @click="toggleSettings()">⚙️</button>
    <div class="bubble" :class="{ on: bubbleOn }">{{ bubble }}</div>
  </header>
</template>
