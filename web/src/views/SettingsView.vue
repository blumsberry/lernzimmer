<script setup lang="ts">
import { ref } from "vue"
import Mascot from "@/components/Mascot.vue"
import AutopilotCard from "@/components/AutopilotCard.vue"
import SyncCard from "@/components/SyncCard.vue"
import { backupObj, decodeBackup, downloadBackup, encodeBackup, restore } from "@/lib/backup"
import { META } from "@/lib/content"
import { checkUpdate } from "@/lib/pwa"
import { STORAGE_OK } from "@/lib/storage"
import { GROUPS, THEMES, themeTileStyle } from "@/lib/themes"
import { copyText } from "@/lib/util"
import { toggleSettings } from "@/router"
import { useSettings } from "@/stores/settings"
import { useUi } from "@/stores/ui"
import { useVocab } from "@/stores/vocab"

const settings = useSettings()
const s = settings.set
const ui = useUi()
const voc = useVocab()
const code = ref("")

function load(o: unknown) {
  restore(o as Parameters<typeof restore>[0])
  ui.toast("Прогресс загружен 💖")
}
function exportFile() {
  downloadBackup()
  ui.toast("Копия сохранена в «Загрузки» 💾")
}
function importFile(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (!f) return
  const r = new FileReader()
  r.onload = () => {
    try { load(JSON.parse(String(r.result))) } catch { ui.toast("Это не файл копии 🙈") }
  }
  r.readAsText(f)
}
async function copyCode() {
  code.value = encodeBackup(backupObj())
  if (await copyText(code.value)) ui.toast("Код скопирован 📋")
  else ui.toast("Выдели код и скопируй вручную")
}
function pasteCode() {
  try { load(decodeBackup(code.value)) } catch { ui.toast("Код не подошёл 🙈") }
}
</script>

<template>
  <button class="back" @click="toggleSettings()">‹ Назад</button>
  <h2>⚙️ Настройки</h2>

  <SyncCard />
  <AutopilotCard />

  <div class="card">
    <h3>🎨 Оформление</h3>
    <div class="opt">
      <span>Новая тема при каждом запуске</span>
      <button class="tog" :class="{ on: s.theme === 'random' }" aria-label="Новая тема при каждом запуске" @click="settings.toggleRandom()"></button>
    </div>
    <div class="opt">
      <span>Случайная тема из</span>
      <div class="pills">
        <button :class="{ on: s.pool !== 'season' }" @click="s.pool = 'all'">всех</button>
        <button :class="{ on: s.pool === 'season' }" @click="s.pool = 'season'">темы сезона</button>
      </div>
    </div>
    <div class="opt">
      <span>Без тёмных тем в случайном выборе</span>
      <button class="tog" :class="{ on: s.noNight }" aria-label="Без тёмных тем" @click="s.noNight = !s.noNight"></button>
    </div>
    <template v-for="[g, title] in GROUPS" :key="g">
      <h3 style="margin: 14px 0 8px">{{ title }}</h3>
      <div class="themes">
        <button v-for="t in THEMES.filter(x => x.g === g)" :key="t.id" class="th" :class="{ on: settings.theme.id === t.id }" :style="themeTileStyle(t)" @click="settings.pinTheme(t.id)">
          <Mascot :type="t.m" :acc="t.acc" />{{ t.name }}
        </button>
      </div>
    </template>
    <p class="small muted">Тапни по теме, чтобы закрепить её. Зверёк вверху от тапа что-нибудь скажет, а от двух быстрых тапов сменит тему 🙂</p>
  </div>

  <div class="card">
    <h3>📖 Размер текста в читалке</h3>
    <div class="pills"><button v-for="n in [16, 17, 18, 19, 20, 22, 24]" :key="n" :class="{ on: s.fs === n }" @click="s.fs = n">{{ n }}</button></div>
  </div>

  <div class="card">
    <h3>💾 Копия прогресса</h3>
    <p class="small">{{ STORAGE_OK ? "✅ Прогресс сохраняется в этом браузере." : "⚠️ Браузер не даёт сохранять прогресс. Открой приложение в Chrome." }}</p>
    <div class="row">
      <button class="btn sm" @click="exportFile">⬇️ Сохранить копию</button>
      <label class="btn sm ghost">📂 Загрузить копию<input type="file" accept=".json,application/json,text/plain" hidden @change="importFile" /></label>
    </div>
    <details style="margin-top: 10px">
      <summary class="small">Через текст (если файл не скачивается)</summary>
      <div class="field"><textarea v-model="code" rows="3" placeholder="Сюда можно вставить код копии"></textarea></div>
      <div class="row">
        <button class="btn sm ghost" @click="copyCode">📋 Скопировать код</button>
        <button class="btn sm ghost" @click="pasteCode">📥 Загрузить из кода</button>
      </div>
    </details>
  </div>

  <div class="card">
    <h3>🌷 О приложении</h3>
    <p class="small">Версия от {{ META.version }}. Текстов: {{ META.texts.length }}. Слов в тренажёре: {{ voc.CARDS.length }}.</p>
    <p class="small muted">Приложение обновляется само: когда открываешь его с интернетом, оно проверяет, нет ли новой версии, и загружает её. Прогресс остаётся.</p>
    <div class="row"><button class="btn sm ghost" @click="checkUpdate">🔄 Проверить обновление</button></div>
  </div>
</template>
