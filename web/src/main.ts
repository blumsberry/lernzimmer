import { createApp } from "vue"
import { createPinia } from "pinia"
import App from "./App.vue"
import { initContent } from "./lib/content"
import { router } from "./router"
import "./styles.css"

/* Первый запуск без интернета: контенту неоткуда взяться — показываем понятный экран с кнопкой «ещё раз». */
function showStartError() {
  const el = document.getElementById("app")!
  el.innerHTML = `<main style="text-align:center;padding:80px 20px">
    <div style="font-size:3rem">🌧</div>
    <h2>Не получилось загрузить тексты</h2>
    <p class="muted">Для первого запуска нужен интернет. Потом всё будет работать и без него.</p>
    <button class="btn" onclick="location.reload()">Попробовать ещё раз</button></main>`
}

try {
  await initContent()
  createApp(App).use(createPinia()).use(router).mount("#app")
} catch (e) {
  console.error(e)
  showStartError()
}
