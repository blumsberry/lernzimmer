/*
 * Синхронизация прогресса через API. Входа нет: у человека личный ключ (lz-…), который хранится на устройстве;
 * другое устройство подключается ссылкой …/#key=<ключ> (или QR-кодом в ⚙️).
 *
 * Прогресс — пять документов (как ключи localStorage): read, vprog, vset, drills, words.
 * Для каждого помним «базу» — последнюю версию, совпадающую с облаком. Изменения ищем сравнением с базой,
 * а при встречных правках сливаем три версии (база, своё, облако) по отдельным записям: карточкам, главам,
 * упражнениям, выборам, словам. Если одна и та же запись изменилась и тут, и там — побеждает облако.
 */
import { reactive, watch } from "vue"
import { LS } from "./storage"
import { useReading, type ReadState } from "@/stores/reading"
import { useVocab } from "@/stores/vocab"

export const SYNC_KEYS = ["read", "vprog", "vset", "drills", "words"] as const
export type SyncKey = (typeof SYNC_KEYS)[number]

interface Doc { key: SyncKey; rev: number; data: unknown; at: string }
interface SyncResponse { user: SyncUser; applied: Partial<Record<SyncKey, number>>; conflicts: Doc[]; docs: Doc[] }
export interface SyncUser { id: string; name: string }

export const sync = reactive({
  key: LS.get<string>("sync.key", ""),
  user: LS.get<SyncUser | null>("sync.user", null),
  last: LS.get<number>("sync.last", 0),
  busy: false,
  error: "",
})

let revs: Partial<Record<SyncKey, number>> = LS.get("sync.revs", {})
let base: Partial<Record<SyncKey, unknown>> = LS.get("sync.base", {})
let timer = 0

/* ---------- сравнение и слияние ---------- */
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x)

/** Равенство по значению (jsonb в базе может переставить ключи). */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const ka = Object.keys(a), kb = Object.keys(b)
  return ka.length === kb.length && ka.every(k => Object.hasOwn(b, k) && same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

/** Трёхстороннее слияние: base — общая версия, local — своё, remote — облако. Пропавшая запись = удалённая. */
export function merge(b: unknown, local: unknown, remote: unknown): unknown {
  if (same(b, local) || same(local, remote)) return remote
  if (same(b, remote)) return local
  if (!isObj(local) || !isObj(remote)) return remote
  const bo = isObj(b) ? b : {}
  const out: Record<string, unknown> = {}
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const v = merge(bo[k], local[k], remote[k])
    if (v !== undefined) out[k] = v
  }
  return out
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/* ---------- доступ к хранилищам ---------- */
function snapshot(): Record<SyncKey, unknown> {
  const r = useReading(), v = useVocab()
  return clone({ read: r.read, vprog: v.prog, vset: v.vset, drills: v.drills, words: v.custom })
}
function apply(next: Partial<Record<SyncKey, unknown>>) {
  const r = useReading(), v = useVocab()
  if (next.read !== undefined && !same(next.read, clone(r.read))) r.replace(next.read as ReadState)
  const vo: Parameters<typeof v.applySynced>[0] = {}
  if (next.vprog !== undefined && !same(next.vprog, clone(v.prog))) vo.vprog = next.vprog as never
  if (next.vset !== undefined && !same(next.vset, clone(v.vset))) vo.vset = next.vset as never
  if (next.drills !== undefined && !same(next.drills, clone(v.drills))) vo.drills = next.drills as never
  if (next.words !== undefined && !same(next.words, clone(v.custom))) vo.words = next.words as never
  if (Object.keys(vo).length) v.applySynced(vo)
}
function saveMeta() {
  LS.set("sync.revs", revs)
  LS.set("sync.base", base)
  LS.set("sync.key", sync.key)
  LS.set("sync.user", sync.user)
  LS.set("sync.last", sync.last)
}

/* ---------- запросы ---------- */
export async function api<T>(path: string, body?: unknown, key = sync.key): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(key ? { Authorization: "Bearer " + key } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  })
  if (res.status === 401) throw new Error("key")
  if (!res.ok) throw new Error((await res.json().catch(() => null) as { error?: string } | null)?.error ?? "http " + res.status)
  return (await res.json()) as T
}

async function register() {
  const r = await api<{ key: string; user: SyncUser }>("/api/register", { name: "" }, "")
  sync.key = r.key
  sync.user = r.user
  revs = {}
  base = {}
  saveMeta()
}

/** Один проход синхронизации (до трёх попыток при встречных правках). */
export async function syncNow(): Promise<boolean> {
  if (sync.busy || !navigator.onLine) return false
  clearTimeout(timer)
  timer = 0
  sync.busy = true
  try {
    if (!sync.key) await register()
    for (let attempt = 0; attempt < 3; attempt++) {
      const local = snapshot()
      const push = SYNC_KEYS.filter(k => !same(local[k], base[k])).map(k => ({ key: k, base: revs[k] ?? 0, data: local[k] }))
      const res = await api<SyncResponse>("/api/sync", { revs, push })
      sync.user = res.user
      const result: Partial<Record<SyncKey, unknown>> = {}
      for (const [k, rev] of Object.entries(res.applied) as [SyncKey, number][]) {
        revs[k] = rev
        base[k] = local[k]
      }
      let again = false
      for (const d of [...res.docs, ...res.conflicts]) {
        const merged = merge(base[d.key], local[d.key], d.data)
        revs[d.key] = d.rev
        base[d.key] = d.data
        result[d.key] = merged
        if (!same(merged, d.data)) again = true
      }
      // правки, сделанные, пока шёл запрос, не теряем
      const now = snapshot()
      const next: Partial<Record<SyncKey, unknown>> = {}
      for (const k of Object.keys(result) as SyncKey[]) next[k] = merge(local[k], result[k], now[k])
      apply(next)
      sync.last = Date.now()
      sync.error = ""
      saveMeta()
      if (!again) break
    }
    return true
  } catch (e) {
    sync.error = e instanceof Error && e.message === "key" ? "Ключ не подошёл" : "Нет связи с облаком — прогресс сохранён на устройстве"
    return false
  } finally {
    sync.busy = false
  }
}

function schedule(ms = 1500) {
  if (timer) return
  timer = window.setTimeout(() => { timer = 0; void syncNow() }, ms)
}

/** Подключить это устройство к прогрессу по чужому (своему же) ключу: всё сливается, облако в приоритете. */
export async function linkKey(key: string): Promise<boolean> {
  const k = key.trim()
  if (!/^lz-[A-Za-z0-9_-]{20,64}$/.test(k)) return false
  const old = { key: sync.key, user: sync.user, revs, base }
  sync.key = k
  revs = {}
  base = {}
  try {
    sync.user = (await api<{ user: SyncUser }>("/api/me")).user
  } catch {
    sync.key = old.key; sync.user = old.user; revs = old.revs; base = old.base
    return false
  }
  saveMeta()
  await syncNow()
  return true
}

export async function setName(name: string): Promise<void> {
  const r = await api<{ user: SyncUser }>("/api/me", { name })
  sync.user = r.user
  saveMeta()
}

export const deviceLink = (): string => `${location.origin}/#key=${sync.key}`

export function startSync(): void {
  const r = useReading(), v = useVocab()
  watch(() => [r.read, v.prog, v.vset, v.drills, v.custom], () => { if (sync.key) schedule() }, { deep: true })
  const refresh = () => { if (!document.hidden) void syncNow() }
  window.addEventListener("online", refresh)
  document.addEventListener("visibilitychange", refresh)
  window.setInterval(refresh, 60000)
  void syncNow()
}
