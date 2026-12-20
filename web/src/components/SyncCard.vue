<script setup lang="ts">
import { computed, ref, watch } from "vue"
import QRCode from "qrcode"
import { copyText } from "@/lib/util"
import { deviceLink, linkKey, setName, sync, syncNow } from "@/lib/sync"
import { useUi } from "@/stores/ui"

/* ⚙️ → Облако: статус, имя, подключение других устройств. */
const ui = useUi()
const name = ref(sync.user?.name ?? "")
watch(() => sync.user?.name, n => { if (n !== undefined) name.value = n })
const qr = ref("")
const showLink = ref(false)
const otherKey = ref("")
const now = ref(Date.now())
setInterval(() => (now.value = Date.now()), 30000)

const status = computed(() => {
  if (sync.busy) return "Синхронизирую… ☁️"
  if (sync.error) return "⚠️ " + sync.error
  if (!sync.last) return "Ещё не синхронизировано"
  const m = Math.round((now.value - sync.last) / 60000)
  return "✅ Синхронизировано " + (m < 1 ? "только что" : m < 60 ? `${m} мин назад` : new Date(sync.last).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))
})

async function saveName() {
  try { await setName(name.value.trim()); ui.toast("Сохранено 💖") } catch { ui.toast("Нет связи с облаком 🙈") }
}
async function toggleLink() {
  showLink.value = !showLink.value
  if (showLink.value && sync.key) qr.value = await QRCode.toDataURL(deviceLink(), { margin: 1, width: 220 })
}
async function copyLink() {
  if (await copyText(deviceLink())) ui.toast("Ссылка скопирована 📋")
  else window.prompt("Скопируй ссылку:", deviceLink())
}
async function connect() {
  const v = otherKey.value.trim().replace(/^.*#key=/, "")
  if (!v) return
  if (!confirm("Подключить это устройство к прогрессу по этому ключу? То, что уже сделано здесь, объединится с облачным.")) return
  if (await linkKey(v)) { otherKey.value = ""; ui.toast("Устройство подключено ☁️") }
  else ui.toast("Ключ не подошёл 🙈")
}
</script>

<template>
  <div class="card">
    <h3>☁️ Облако</h3>
    <p class="small">Прогресс сохраняется на сервере и одинаков на всех твоих устройствах. Без интернета всё работает, а изменения отправятся позже.</p>
    <p class="small muted">{{ status }}</p>
    <div class="row"><button class="btn sm ghost" :disabled="sync.busy" @click="syncNow()">🔄 Синхронизировать сейчас</button></div>

    <template v-if="sync.key">
      <div class="field" style="margin-top: 12px">
        <span class="small" style="font-weight: 800">Как тебя зовут</span>
        <div class="row" style="flex-wrap: nowrap">
          <input v-model="name" placeholder="Имя" maxlength="60" style="flex: 1; min-width: 0" @keydown.enter="saveName" />
          <button class="btn sm" @click="saveName">Сохранить</button>
        </div>
        <span class="small muted">Это имя Claude увидит рядом с твоими выборами в историях.</span>
      </div>

      <div style="margin-top: 12px">
        <button class="btn sm ghost" @click="toggleLink">📱 {{ showLink ? "Скрыть" : "Подключить другое устройство" }}</button>
        <div v-if="showLink" class="card soft" style="text-align: center; margin-top: 10px">
          <p class="small">Открой эту ссылку на другом устройстве или наведи камеру телефона на код:</p>
          <img v-if="qr" :src="qr" alt="QR-код ссылки" width="220" height="220" style="border-radius: 12px; background: #fff" />
          <div class="row" style="justify-content: center; margin-top: 8px"><button class="btn sm" @click="copyLink">📋 Скопировать ссылку</button></div>
          <p class="small muted" style="margin-bottom: 0">Ссылка — это ключ к твоему прогрессу. Не публикуй её и не отправляй никому, кроме себя.</p>
        </div>
      </div>
    </template>

    <details style="margin-top: 12px">
      <summary class="small">У меня уже есть ссылка или ключ</summary>
      <div class="field">
        <input v-model="otherKey" placeholder="Вставь ссылку или ключ lz-…" autocapitalize="off" spellcheck="false" />
      </div>
      <button class="btn sm ghost" @click="connect">Подключить это устройство</button>
    </details>
  </div>
</template>
