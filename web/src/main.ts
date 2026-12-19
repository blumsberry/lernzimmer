import { createApp } from "vue"
import { createPinia } from "pinia"
import App from "./App.vue"
import { initContent } from "./lib/content"
import { router } from "./router"
import "./styles.css"

await initContent()

createApp(App).use(createPinia()).use(router).mount("#app")
