<script setup lang="ts">
import { computed, reactive, ref } from "vue"
import DeWord from "@/components/DeWord.vue"
import { go } from "@/router"
import { LS } from "@/lib/storage"
import { today } from "@/lib/util"
import { useUi } from "@/stores/ui"
import { useVocab } from "@/stores/vocab"

/* Экран тренажёра слов: счётчики, трудные слова, «Мои слова», группы, настройки урока. */
const voc = useVocab()
const ui = useUi()

const counts = computed(() => {
  const t = today(), act = voc.activeCards()
  const due = act.filter(c => voc.isDue(c, t)).length
  const fresh = act.filter(voc.isNew).length
  const left = Math.max(0, voc.vset.perDay - voc.unknownToday(t))
  const known = voc.CARDS.filter(c => (voc.st(c)?.[0] ?? 0) >= 3).length
  return { due, fresh, left, newN: Math.min(left, fresh), known }
})
const hard = computed(() => voc.CARDS.filter(c => (voc.st(c)?.[2] ?? 0) >= 2).sort((a, b) => voc.st(b)![2]! - voc.st(a)![2]!).slice(0, 8))
const mine = computed(() => Object.entries(voc.custom).reverse())
const inLesson = computed(() => !!voc.ss && !voc.ss.finished)

function start(extra = 0) {
  voc.startSession(extra)
  void go("/words/lesson")
}

/* «Мои слова» */
const openMine = ref<boolean>(LS.get("ui.openMine", false))
const onMineToggle = (e: Event) => LS.set("ui.openMine", (openMine.value = (e.target as HTMLDetailsElement).open))
const nw = reactive({ de: "", ru: "", ex: "" })
function addMine() {
  if (!nw.de.trim() || !nw.ru.trim()) { ui.toast("Нужны слово и перевод"); return }
  voc.addWord({ de: nw.de, ru: nw.ru, ex: nw.ex, src: "вручную" })
  nw.de = nw.ru = nw.ex = ""
  ui.toast("Добавлено ⭐")
}
function delMine(id: string) {
  if (confirm("Удалить слово из «Моих слов»?")) voc.removeWord(id)
}

const lessonTag = (l: number) => (l === 60 ? "⭐" : l > 30 ? "кн." : l === 21 ? "доп." : "L" + l)
const lessonPct = (l: number) => {
  const cs = voc.CARDS.filter(c => c.l === l), k = cs.filter(c => voc.st(c)).length
  return Math.round((100 * k) / Math.max(1, cs.length)) + "%"
}
</script>

<template>
  <h2>🧠 Слова</h2>
  <div class="card">
    <div class="counts">
      <div class="c"><b>{{ counts.due }}</b><span>повторить</span></div>
      <div class="c"><b>{{ counts.newN }}</b><span>новых</span></div>
      <div class="c"><b>{{ counts.known }}</b><span>выучено</span></div>
    </div>
    <div class="row" style="margin-top: 12px">
      <button v-if="inLesson" class="btn" @click="go('/words/lesson')">▶ Продолжить урок</button>
      <button class="btn" :class="{ ghost: inLesson }" :disabled="!(counts.due || counts.newN)" @click="start()">🌸 {{ inLesson ? "Новый урок" : "Начать урок" }}</button>
      <button v-if="counts.left === 0 && counts.fresh" class="btn ghost" @click="start(5)">+5 новых</button>
    </div>
    <p class="small muted" style="margin: 10px 0 0">
      Урок — до {{ voc.vset.len }} карточек. Новые слова берутся вперемешку из включённых групп; сначала узнаёшь немецкое слово, а когда оно закрепится, вспоминаешь его по русскому переводу.
    </p>
  </div>

  <div v-if="hard.length" class="card">
    <h3>🌧 Трудные слова</h3>
    <ul class="hard">
      <li v-for="c in hard" :key="c.id"><span><DeWord :de="c.de" /></span><span class="ru">{{ c.ru }}</span></li>
    </ul>
  </div>

  <div class="card">
    <details :open="openMine" @toggle="onMineToggle">
      <summary>⭐ Мои слова ({{ mine.length }})</summary>
      <div class="field" style="margin-top: 10px">
        <input v-model="nw.de" placeholder="Wort, напр. der Knöchel" autocapitalize="off" />
        <input v-model="nw.ru" placeholder="перевод" />
        <input v-model="nw.ex" placeholder="пример (не обязательно)" />
      </div>
      <button class="btn sm" @click="addMine">Добавить</button>
      <ul class="wl" style="margin-top: 8px">
        <li v-for="[id, w] in mine" :key="id">
          <span class="de"><DeWord :de="w.de" /><span class="ru">{{ w.ru }}</span></span>
          <button class="star on" aria-label="Удалить" @click="delMine(id)">🗑</button>
        </li>
      </ul>
    </details>
  </div>

  <div class="card">
    <details>
      <summary>📚 Группы слов</summary>
      <p class="small muted">Выключенные группы не попадают в уроки и тренажёры рода и множественного числа.</p>
      <div v-for="l in voc.LESSONS" :key="l" class="lesson">
        <span class="nm"><small>{{ lessonTag(l) }}</small>{{ voc.LESSON_NAMES[l] || "" }}<div class="bar"><i :style="{ width: lessonPct(l) }"></i></div></span>
        <button class="tog" :class="{ on: !voc.vset.off.includes(l) }" :aria-label="'Группа ' + (voc.LESSON_NAMES[l] || l)" @click="voc.toggleLesson(l)"></button>
      </div>
    </details>
  </div>

  <div class="card">
    <details>
      <summary>🛠 Настройки урока</summary>
      <div class="opt">
        <span>Новых слов в день</span>
        <div class="pills"><button v-for="n in [5, 10, 15, 20, 30]" :key="n" :class="{ on: voc.vset.perDay === n }" @click="voc.setV('perDay', n)">{{ n }}</button></div>
      </div>
      <div class="opt">
        <span>Карточек за урок</span>
        <div class="pills"><button v-for="n in [10, 20, 30]" :key="n" :class="{ on: voc.vset.len === n }" @click="voc.setV('len', n)">{{ n }}</button></div>
      </div>
      <div class="opt">
        <span>Вписывать немецкое слово</span>
        <button class="tog" :class="{ on: voc.vset.typing }" aria-label="Вписывать немецкое слово" @click="voc.setV('typing', !voc.vset.typing)"></button>
      </div>
      <div class="opt">
        <span>Порядок новых слов</span>
        <div class="pills">
          <button :class="{ on: voc.vset.mix === 'rand' }" @click="voc.setV('mix', 'rand')">вперемешку</button>
          <button :class="{ on: voc.vset.mix === 'ord' }" @click="voc.setV('mix', 'ord')">по порядку</button>
        </div>
      </div>
    </details>
  </div>
</template>
