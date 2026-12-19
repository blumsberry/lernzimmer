<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue"
import DeWord from "@/components/DeWord.vue"
import GapText from "@/components/GapText.vue"
import Mascot from "@/components/Mascot.vue"
import UmlautKeys from "@/components/UmlautKeys.vue"
import { goUp } from "@/router"
import { FIXCASE, genderTip, KASNAME, PREPS, useDrills, type ChoiceItem, type DrillItem, type Rek, type Verb } from "@/stores/drills"
import type { Card, DrillType } from "@/stores/vocab"

const props = defineProps<{ type: string }>()
const dr = useDrills()

if (!dr.isDrillType(props.type)) void goUp("/drills")
else if (!dr.q || dr.q.type !== props.type) dr.startDrill(props.type)

const Q = computed(() => dr.q)
const d = computed(() => (Q.value ? dr.DRILL[Q.value.type] : null))
const it = computed(() => (Q.value && !Q.value.finished ? Q.value.items[Q.value.i]! : null))
const back = computed(() => Q.value?.phase === "back")
const pct = computed(() => (Q.value ? Math.round((100 * Q.value.i) / Q.value.items.length) + "%" : "0%"))
/* Для удобства шаблона — текущий вопрос в нужном виде. */
const card = computed(() => it.value as Card)
const verb = computed(() => it.value as Verb)
const ch = computed(() => it.value as ChoiceItem)
const rek = computed(() => it.value as Rek)
const cls = (o: string, right: string) => (back.value ? (o === right ? "right" : o === Q.value?.given ? "wrong" : "") : "")

const plural = ref("")
const forms = ref(["", "", ""])
const ans = ref<HTMLInputElement>()
const vf = ref<HTMLInputElement[]>([])
watch(() => [Q.value?.i, Q.value?.type, Q.value?.items], async () => {
  plural.value = ""
  forms.value = ["", "", ""]
  await nextTick()
  if (!("ontouchstart" in window)) (ans.value ?? vf.value[0])?.focus()
}, { immediate: true })

function nextForm(n: number) {
  if (n < 2) vf.value[n + 1]?.focus()
  else dr.checkVerb(forms.value)
}
function next() {
  dr.next()
  window.scrollTo(0, 0)
}
function leave() {
  dr.stop()
  void goUp("/drills")
}
const verbLabels = ["er … (Präsens)", "er … (Präteritum)", "er … (Perfekt: hat/ist …)"]
const filled = (q: string, a: string) => q.replace(/_{3,}/, a)
const why = computed(() => (rek.value ? (FIXCASE[rek.value.prep] ? `${rek.value.prep} всегда с ${KASNAME[rek.value.kas]}.` : `${rek.value.prep} бывает с обоими падежами; здесь — ${KASNAME[rek.value.kas]}.`) : ""))

/* Итог: что повторить. */
function line(type: DrillType, x: DrillItem): string {
  if (type === "v" || type === "vr") { const v = x as Verb; return `${v.inf}: ${v.prat}, ${v.perf}` }
  if (type === "g" || type === "p") { const c = x as Card; return c.de + (type === "p" ? " — die " + c.pl : "") }
  if (type === "r") { const r = x as Rek; return `${r.verb} ${r.prep} + ${KASNAME[r.kas]}` }
  const c = x as ChoiceItem
  return filled(c.q, c.a)
}
const title = computed(() => {
  const q = Q.value
  if (!q) return ""
  const n = q.items.length
  return q.right === n ? "Perfekt! 🏆" : q.right >= n * 0.7 ? "Sehr gut! 💖" : "Weiter üben! 🌱"
})
</script>

<template>
  <template v-if="Q && d && Q.finished">
    <div class="card end">
      <Mascot />
      <h2 style="margin: 6px 0">{{ title }}</h2>
      <p>{{ d.name }}: <b>{{ Q.right }}</b> из <b>{{ Q.items.length }}</b></p>
      <div v-if="Q.wrong.length" class="card soft" style="text-align: left">
        <h3>Повторить:</h3>
        <ul class="hard"><li v-for="(x, i) in Q.wrong" :key="i">{{ line(Q.type, x) }}</li></ul>
      </div>
      <div class="row" style="justify-content: center">
        <button class="btn" @click="dr.startDrill(Q.type)">Ещё раз</button>
        <button class="btn ghost" @click="leave">Ко всем</button>
      </div>
    </div>
  </template>

  <template v-else-if="Q && d && it">
    <div class="prog">
      <button class="back" aria-label="Выйти из тренажёра" @click="leave">✕</button>
      <div class="bar"><i :style="{ width: pct }"></i></div>
      <span>{{ Q.i + 1 }}/{{ Q.items.length }}</span>
    </div>
    <div class="tcard">
      <div class="tags"><span class="chip acc">{{ d.em }} {{ d.name }}</span></div>

      <!-- род -->
      <template v-if="Q.type === 'g'">
        <div class="prompt de"><DeWord v-if="back" :de="card.de" /><template v-else>{{ card.de.slice(4) }}</template></div>
        <div class="hintline">{{ card.ru }}</div>
        <div class="choices three">
          <button v-for="a in ['der', 'die', 'das']" :key="a" :class="cls(a, card.de.slice(0, 3))" @click="dr.pickGender(a)">{{ a }}</button>
        </div>
        <template v-if="back">
          <div v-if="genderTip(card)" class="verdict">{{ genderTip(card) }}</div>
          <div v-if="!Q.ok" class="row" style="margin-top: auto"><button class="btn" style="flex: 1" @click="next">Дальше →</button></div>
        </template>
      </template>

      <!-- множественное число -->
      <template v-else-if="Q.type === 'p'">
        <div class="prompt de"><DeWord :de="card.de" /></div>
        <div class="hintline">{{ card.ru }} · напиши мн. число без артикля</div>
        <div v-if="!back" class="entry">
          <input ref="ans" v-model="plural" placeholder="Plural…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" @keydown.enter.prevent="dr.checkPlural(plural)" />
          <UmlautKeys />
          <div class="row">
            <button class="btn" style="flex: 1" @click="dr.checkPlural(plural)">Проверить</button>
            <button class="btn ghost" @click="dr.skip()">Не знаю</button>
          </div>
        </div>
        <template v-else>
          <div class="verdict" :class="Q.ok ? 'ok' : 'bad'"><template v-if="Q.ok">Верно! 💖</template><template v-else>Ты написала: <s>{{ Q.given || "—" }}</s></template></div>
          <div class="big">die {{ card.pl }}</div>
          <div class="row" style="margin-top: auto"><button class="btn" style="flex: 1" @click="next">Дальше →</button></div>
        </template>
      </template>

      <!-- формы глаголов -->
      <template v-else-if="Q.type === 'v'">
        <div class="prompt de">{{ verb.inf }}</div>
        <div class="hintline">{{ verb.ru }}</div>
        <div v-if="!back" class="entry">
          <input
            v-for="(l, i) in verbLabels" :key="i" ref="vf" v-model="forms[i]" :placeholder="l"
            autocomplete="off" autocapitalize="off" spellcheck="false" @keydown.enter.prevent="nextForm(i)"
          />
          <UmlautKeys />
          <div class="row">
            <button class="btn" style="flex: 1" @click="dr.checkVerb(forms)">Проверить</button>
            <button class="btn ghost" @click="dr.skip()">Не знаю</button>
          </div>
        </div>
        <template v-else>
          <div class="ans">
            <div v-for="(w, i) in [verb.pres, verb.prat, verb.perf]" :key="i" class="verdict" :class="Q.res?.[i] ? 'ok' : 'bad'">
              {{ Q.res?.[i] ? "✓" : "✗" }} {{ w }}<template v-if="!Q.res?.[i] && Array.isArray(Q.given) && Q.given[i]"> <s class="small">{{ Q.given[i] }}</s></template>
            </div>
          </div>
          <div class="row" style="margin-top: auto"><button class="btn" style="flex: 1" @click="next">Дальше →</button></div>
        </template>
      </template>

      <!-- узнай глагол -->
      <template v-else-if="Q.type === 'vr'">
        <div class="prompt de">er {{ Q.form }}</div>
        <div class="hintline">Какой это глагол?</div>
        <div class="choices"><button v-for="(o, i) in Q.opts ?? []" :key="i" :class="cls(o, verb.inf)" @click="dr.pickVerb(o)">{{ o }}</button></div>
        <template v-if="back">
          <div class="verdict">{{ verb.inf }} — {{ verb.ru }}<br /><span class="small">{{ verb.pres }} · {{ verb.prat }} · {{ verb.perf }}</span></div>
          <div v-if="!Q.ok" class="row" style="margin-top: auto"><button class="btn" style="flex: 1" @click="next">Дальше →</button></div>
        </template>
      </template>

      <!-- падеж после предлога / предлог с существительным -->
      <template v-else-if="Q.type === 'k' || Q.type === 'o'">
        <div class="prompt"><GapText :q="ch.q" /></div>
        <div class="choices" :class="{ three: (Q.opts ?? []).length === 3 }">
          <button v-for="(o, i) in Q.opts ?? []" :key="i" :class="cls(o, ch.a)" @click="dr.pickOption(i)">{{ o }}</button>
        </div>
        <template v-if="back">
          <div class="verdict">{{ filled(ch.q, ch.a) }}<br /><span class="small">{{ ch.note }}</span></div>
          <div v-if="!Q.ok" class="row" style="margin-top: auto"><button class="btn" style="flex: 1" @click="next">Дальше →</button></div>
        </template>
      </template>

      <!-- управление глаголов -->
      <template v-else-if="Q.type === 'r'">
        <div class="prompt de">{{ rek.verb }} <span class="muted">…</span></div>
        <div class="hintline">{{ rek.ru }}</div>
        <div v-if="!back && Q.step === 0" class="choices" style="grid-template-columns: repeat(4, 1fr)">
          <button v-for="p in PREPS" :key="p" @click="dr.pickPrep(p)">{{ p }}</button>
        </div>
        <template v-else-if="!back && Q.step === 1">
          <div class="hintline">{{ rek.prep }} — с каким падежом?</div>
          <div class="choices"><button @click="dr.pickCase('A')">Akkusativ</button><button @click="dr.pickCase('D')">Dativ</button></div>
        </template>
        <template v-else>
          <div class="verdict" :class="Q.ok ? 'ok' : 'bad'">{{ Q.ok ? "Верно! 💖" : "Не то: " + (Q.given || "") }}</div>
          <div class="big" style="font-size: 1.4rem">{{ rek.verb }} <span class="g-der">{{ rek.prep }}</span> + {{ KASNAME[rek.kas] }}</div>
          <div class="small muted">{{ why }}</div>
          <div v-if="rek.ex" class="exs">{{ rek.ex }}</div>
          <div class="row" style="margin-top: auto"><button class="btn" style="flex: 1" @click="next">Дальше →</button></div>
        </template>
      </template>
    </div>
  </template>
</template>
