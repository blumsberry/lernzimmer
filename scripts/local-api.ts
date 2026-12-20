/*
 * Локальный сервер для разработки и проверки: API из api/ на PGlite (Postgres в памяти) + собранный сайт из dist/.
 *   npm run api:local                     — http://localhost:4174 (для `npm run dev` Vite проксирует /api сюда)
 *   LZ_PORT=4180 LZ_PGDATA=./.pgdata …    — другой порт / база на диске
 */
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { PGlite } from "@electric-sql/pglite"
import { setQuery, type Query } from "../api/_lib/db.ts"
import { migrate, syncContent } from "./db-sync.ts"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const DIST = path.join(ROOT, "dist")
const PORT = Number(process.env.LZ_PORT ?? 4174)
process.env.LZ_LOCAL_ADMIN = "1"

const pg = new PGlite(process.env.LZ_PGDATA)
const q: Query = async (text, params) => (await pg.query(text, params ?? [])).rows as Record<string, unknown>[]
setQuery(q)
await migrate(q)
await syncContent(q)

type Handler = { fetch(request: Request): Promise<Response> }
const routes: Record<string, Handler> = {}
for (const f of fs.readdirSync(path.join(ROOT, "api"))) {
  if (/^[a-z]+\.ts$/.test(f)) routes[f.slice(0, -3)] = (await import(path.join(ROOT, "api", f))).default as Handler
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png",
  ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json", ".svg": "image/svg+xml",
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`)
    // те же переписывания адресов, что в vercel.json
    const wk = url.pathname.match(/^\/\.well-known\/oauth-(protected-resource|authorization-server)(\/api\/mcp)?$/)
    const oa = url.pathname.match(/^\/oauth\/(register|authorize|token)$/)
    if (wk || oa) {
      url.searchParams.set("op", wk ? (wk[1] === "protected-resource" ? "resource" : "issuer") : oa![1]!)
      url.pathname = "/api/oauth"
    }
    if (url.pathname.startsWith("/api/")) {
      const h = routes[url.pathname.slice(5)]
      if (!h) { res.writeHead(404).end(); return }
      const chunks: Buffer[] = []
      for await (const c of req) chunks.push(c as Buffer)
      const body = chunks.length ? Buffer.concat(chunks) : undefined
      const r = await h.fetch(new Request(url, { method: req.method, headers: req.headers as Record<string, string>, body: req.method === "GET" || req.method === "HEAD" ? undefined : body }))
      res.writeHead(r.status, Object.fromEntries(r.headers.entries()))
      res.end(Buffer.from(await r.arrayBuffer()))
      return
    }
    let file = path.join(DIST, decodeURIComponent(url.pathname))
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, "index.html")
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream", "Cache-Control": "no-cache" })
    fs.createReadStream(file).pipe(res)
  } catch (e) {
    console.error(e)
    res.writeHead(500).end(String(e))
  }
})
server.listen(PORT, () => console.log(`local API + dist: http://localhost:${PORT}`))
