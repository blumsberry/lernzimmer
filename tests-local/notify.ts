/* Проверка звонка автопилоту: npx tsx tests-local/notify.ts (PGlite в памяти, без сети). */
import { PGlite } from "@electric-sql/pglite"
import { setQuery, type Query } from "../api/_lib/db.ts"
import { notifyStoryChoice } from "../api/_lib/notify.ts"
import { migrate, syncContent } from "../scripts/db-sync.ts"

const pg = new PGlite()
const q: Query = async (text, params) => (await pg.query(text, params ?? [])).rows as Record<string, unknown>[]
setQuery(q)
await migrate(q)
await syncContent(q)
const owner = String((await q("INSERT INTO lz_users (key_hash, name, role) VALUES ('h1', 'Анечка', 'owner') RETURNING id"))[0]!.id)
const fires: string[] = []
let status = 201
const fire = async (_u: string, _t: string, text: string) => { fires.push(text); return status }
const read = (fin: string) => ({ ch: { schnee02: { c1: "b", c5: fin } } })
const check = (name: string, ok: boolean) => { console.log(ok ? "ok  " : "FAIL", name); if (!ok) process.exitCode = 1 }

delete process.env.LZ_FIRE_TOKEN
process.env.LZ_FIRE_URL = "http://fire.test/fire"
check("без токена — тишина", !(await notifyStoryChoice(q, owner, read("a"), fire)).fired && fires.length === 0)
process.env.LZ_FIRE_TOKEN = "t"
check("сюжетный выбор — звонок", (await notifyStoryChoice(q, owner, read("a"), fire)).fired && fires.length === 1)
check("тот же выбор — без повтора", !(await notifyStoryChoice(q, owner, read("a"), fire)).fired && fires.length === 1)
status = 500
check("другой выбор, звонок не прошёл", !(await notifyStoryChoice(q, owner, read("b"), fire)).fired && fires.length === 2)
check("сразу — не повторяем", !(await notifyStoryChoice(q, owner, read("b"), fire)).fired && fires.length === 2)
await q("UPDATE lz_notify SET at = now() - interval '20 minutes' WHERE key = 'schnee02:b'")
status = 200
check("через 15+ минут — повтор", (await notifyStoryChoice(q, owner, read("b"), fire)).fired && fires.length === 3)
await q("UPDATE lz_notify SET at = now() - interval '20 minutes' WHERE key = 'schnee02:b'")
check("после удачного — больше не звоним", !(await notifyStoryChoice(q, owner, read("b"), fire)).fired && fires.length === 3)
check("выбор в старой главе — тишина", !(await notifyStoryChoice(q, owner, { ch: { schnee01: { c9: "a" } } }, fire)).fired && fires.length === 3)
// настройки из приложения важнее переменных Vercel
const { fireConfig } = await import("../api/_lib/notify.ts")
await q("INSERT INTO lz_settings (key, value) VALUES ('fire_url', 'https://api.anthropic.com/v1/claude_code/routines/trig_APPAPPAPPAPP/fire'), ('fire_token', 'sk-ant-app')")
const cfg = await fireConfig(q)
check("адрес и токен из приложения", cfg.url!.includes("APPAPP") && cfg.token === "sk-ant-app" && cfg.from.url === "app")
delete process.env.LZ_FIRE_TOKEN; delete process.env.LZ_FIRE_URL
let got = ""
await notifyStoryChoice(q, owner, read("c"), async (u, t) => { got = u + " " + t; return 200 })
check("звонок по настройкам из приложения", got.includes("APPAPP") && got.endsWith("sk-ant-app"))
console.log(fires.at(-1))
