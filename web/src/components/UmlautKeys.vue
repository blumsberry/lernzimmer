<script lang="ts">
/* Кнопки ä ö ü ß: вставляют букву в последнее поле ввода, не забирая у него фокус. */
let lastInput: HTMLInputElement | null = null
document.addEventListener("focusin", e => {
  if (e.target instanceof HTMLInputElement) lastInput = e.target
})

function insert(k: string) {
  const active = document.activeElement
  const inp = active instanceof HTMLInputElement ? active : lastInput && document.contains(lastInput) ? lastInput : null
  if (!inp) return
  const p = inp.selectionStart ?? inp.value.length
  inp.value = inp.value.slice(0, p) + k + inp.value.slice(inp.selectionEnd ?? p)
  inp.dispatchEvent(new Event("input", { bubbles: true }))
  inp.focus()
  inp.setSelectionRange(p + 1, p + 1)
}
</script>

<script setup lang="ts">
const keys = ["ä", "ö", "ü", "ß"]
</script>

<template>
  <div class="keys">
    <button v-for="k in keys" :key="k" type="button" @mousedown.prevent @click="insert(k)">{{ k }}</button>
  </div>
</template>
