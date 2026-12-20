// После публикации через коннектор повторная заливка из git не должна трогать главу из коннектора и её глоссарий.
import { PGlite } from "@electric-sql/pglite"
import { setQuery, type Query } from "../api/_lib/db.ts"
import { rebuildGloss, writeText } from "../api/_lib/store.ts"
import { parseTextSrc } from "../api/_lib/format.ts"
import { migrate, syncContent } from "../scripts/db-sync.ts"
const pg = new PGlite()
const q: Query = async (t, p) => (await pg.query(t, p ?? [])).rows as Record<string, unknown>[]
setQuery(q)
await migrate(q); await syncContent(q, () => {})
const t = { ...parseTextSrc("@ Eingeschneit | Folge 3: X\n# S\nDer Zwergpudel schläft.\n= Пудель спит.\n"), id: "schnee03", num: 3 }
await q("INSERT INTO lz_gloss_extra (text_id, lines) VALUES ('schnee03', 'Zwergpudel = пудель')")
await writeText(q, t as never, { pos: 1_000_000, source: "api", srcText: "x", srcEx: null })
await rebuildGloss(q)
await migrate(q)
const r = await syncContent(q, s => console.log(s))
const rows = await q("SELECT id, source FROM lz_texts WHERE id = 'schnee03'")
const g = (await q("SELECT data FROM lz_content WHERE key = 'gloss'"))[0]!.data as { f: Record<string, number> }
console.log("api text kept:", rows.length === 1 && rows[0]!.source === "api", "| gloss keeps extra:", "Zwergpudel" in g.f, "| changed on resync:", r.changed)
const order = await q(`SELECT id FROM lz_texts t ORDER BY (SELECT min(s.pos) FROM lz_texts s WHERE s.meta->>'series' = t.meta->>'series'), (t.meta->>'num')::int, t.id`)
console.log("order tail:", order.slice(-3).map(x => x.id).join(", "))
