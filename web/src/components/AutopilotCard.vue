<script setup lang="ts">
import { onMounted, reactive, ref } from "vue"
import { api, sync } from "@/lib/sync"
import { useUi } from "@/stores/ui"

/* ⚙️ → Автопилот (только у владелицы): куда приложение звонит Claude после сюжетного выбора в Eingeschneit. */
interface Call { code: string; ok: boolean | null; status: number | null; tries: number; at: string }
interface State { url: string | null; token: string | null; from: { url: string | null; token: string | null }; calls: Call[] }

const ui = useUi()
const st = ref<State | null>(null)
const form = reactive({ url: "", token: "" })
const busy = ref(false)

const ERR: Record<string, string> = {
  bad_url: "Адрес не похож на Fire URL задачи (https://api.anthropic.com/v1/claude_code/routines/trig_…/fire) 🙈",
  bad_token: "Токен не похож на токен задачи (sk-ant-…) 🙈",
  not_configured: "Сначала укажи адрес и токен",
}
const say = (e: unknown) => ui.toast(ERR[e instanceof Error ? e.message : ""] ?? "Нет связи с облаком 🙈", 3500)

function show(s: State) {
  st.value = s
  form.url = s.url ?? ""
  form.token = ""
}
async function load() {
  if (!sync.key) return
  try { show(await api<State>("/api/autopilot")) } catch { st.value = null } // не владелица или нет связи — карточки нет
}
async function save() {
  const body: { url?: string; token?: string } = {}
  if (form.url.trim() !== (st.value?.url ?? "")) body.url = form.url.trim()
  if (form.token.trim()) body.token = form.token.trim()
  if (!Object.keys(body).length) { ui.toast("Ничего не поменялось"); return }
  busy.value = true
  try { show(await api<State>("/api/autopilot", body)); ui.toast("Сохранено 🤖") } catch (e) { say(e) } finally { busy.value = false }
}
async function forgetToken() {
  if (!confirm("Убрать токен из приложения? Тогда приложение перестанет звать Claude (если токена нет и в Vercel).")) return
  busy.value = true
  try { show(await api<State>("/api/autopilot", { token: "" })); ui.toast("Токен убран") } catch (e) { say(e) } finally { busy.value = false }
}
async function test() {
  busy.value = true
  try {
    const r = await api<{ ok: boolean; status: number }>("/api/autopilot", { test: true })
    ui.toast(r.ok ? "Звонок принят ✅ Задача запустилась" : `Звонок не прошёл (ответ ${r.status || "нет"}) 🙈`, 3500)
  } catch (e) { say(e) } finally { busy.value = false }
}
const when = (at: string) => new Date(at).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
const src = (f: string | null) => (f === "env" ? " (из Vercel)" : "")

onMounted(load)
</script>

<template>
  <div v-if="st" class="card">
    <h3>🤖 Автопилот Eingeschneit</h3>
    <p class="small">Когда ты делаешь выбор в конце главы, приложение сразу зовёт Claude — и он пишет следующую главу.</p>
    <div class="field">
      <span class="small" style="font-weight: 800">Fire URL задачи{{ src(st.from.url) }}</span>
      <input v-model="form.url" placeholder="https://api.anthropic.com/v1/claude_code/routines/trig_…/fire" autocapitalize="off" spellcheck="false" />
    </div>
    <div class="field">
      <span class="small" style="font-weight: 800">Токен задачи</span>
      <input v-model="form.token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"
        :placeholder="st.token ? `задан: ${st.token}${src(st.from.token)} — вставь новый, чтобы заменить` : 'не задан — вставь sk-ant-…'" />
      <span class="small muted">Токен хранится только на сервере, обратно в приложение не показывается.</span>
    </div>
    <div class="row">
      <button class="btn sm" :disabled="busy" @click="save">Сохранить</button>
      <button class="btn sm ghost" :disabled="busy || !st.url || !st.token" @click="test">📞 Пробный звонок</button>
      <button v-if="st.from.token === 'app'" class="btn sm ghost" :disabled="busy" @click="forgetToken">Убрать токен</button>
    </div>
    <template v-if="st.calls.length">
      <p class="small" style="font-weight: 800; margin: 12px 0 4px">Последние звонки</p>
      <p v-for="c in st.calls" :key="c.at + c.code" class="small muted" style="margin: 2px 0">
        {{ c.ok ? "✅" : c.ok === false ? "⚠️" : "⏳" }} {{ c.code }} · {{ when(c.at) }}<template v-if="c.ok === false"> · ответ {{ c.status ?? "нет" }}</template>
      </p>
    </template>
  </div>
</template>
