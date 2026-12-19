<script setup lang="ts">
import { goUp } from "@/router"

const rows = [
  ["für, um, durch, gegen, ohne, bis", "только Akkusativ"],
  ["aus, bei, mit, nach, seit, von, zu, gegenüber, außer", "только Dativ"],
  ["in, an, auf, über, unter, vor, hinter, neben, zwischen", "Wohin? → Akkusativ · Wo? → Dativ"],
  ["wegen, während, trotz, statt", "Genitiv (в разговорной речи часто Dativ)"],
]
const art = [
  ["", "m", "f", "n", "Pl."],
  ["Nom.", "der / ein", "die / eine", "das / ein", "die / —"],
  ["Akk.", "den / einen", "die / eine", "das / ein", "die / —"],
  ["Dat.", "dem / einem", "der / einer", "dem / einem", "den / — (+n)"],
]
</script>

<template>
  <button class="back" @click="goUp('/drills')">‹ Тренажёры</button>
  <div class="card">
    <h3>📋 Падеж после предлога</h3>
    <table class="cheat"><tr v-for="[a, b] in rows" :key="a"><td>{{ a }}</td><td>{{ b }}</td></tr></table>
  </div>
  <div class="card">
    <h3>Артикли</h3>
    <table class="cheat"><tr v-for="(r, i) in art" :key="i"><td v-for="(x, j) in r" :key="j">{{ x }}</td></tr></table>
    <p class="small muted">
      Слияния: in+dem = <b>im</b>, in+das = <b>ins</b>, an+dem = <b>am</b>, an+das = <b>ans</b>, zu+dem = <b>zum</b>, zu+der = <b>zur</b>,
      bei+dem = <b>beim</b>, von+dem = <b>vom</b>.
    </p>
  </div>
  <div class="card">
    <h3>Wo? или Wohin?</h3>
    <p>🧸 <b>liegen, stehen, sitzen, hängen (висеть)</b> — где? → Dativ<br />🎁 <b>legen, stellen, setzen, hängen (вешать)</b> — куда? → Akkusativ</p>
    <p class="small muted">Er legt das Buch auf <b>den</b> Tisch. — Das Buch liegt auf <b>dem</b> Tisch.</p>
  </div>
</template>
