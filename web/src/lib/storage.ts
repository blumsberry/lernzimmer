/* localStorage с префиксом lz. — те же ключи, что в старой версии (копии прогресса совместимы). */

function probe(): boolean {
  try {
    localStorage.setItem("lz.__t", "1")
    const ok = localStorage.getItem("lz.__t") === "1"
    localStorage.removeItem("lz.__t")
    return ok
  } catch {
    return false
  }
}

export let STORAGE_OK = probe()

export const LS = {
  get<T>(key: string, def: T): T {
    try {
      const v = localStorage.getItem("lz." + key)
      return v == null ? def : (JSON.parse(v) as T)
    } catch {
      return def
    }
  },
  set(key: string, value: unknown): boolean {
    try {
      localStorage.setItem("lz." + key, JSON.stringify(value))
      return true
    } catch {
      STORAGE_OK = false
      return false
    }
  },
}
