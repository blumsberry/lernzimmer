/*
 * OAuth для коннектора Claude. Адреса (vercel.json переписывает на эту функцию):
 *   /.well-known/oauth-protected-resource[/api/mcp]  → ?op=resource
 *   /.well-known/oauth-authorization-server           → ?op=issuer
 *   /oauth/register (POST)                            → ?op=register  — динамическая регистрация клиента
 *   /oauth/authorize (GET страница, POST согласие)    → ?op=authorize
 *   /oauth/token (POST)                               → ?op=token
 */
import { db } from "./_lib/db.js"
import { hashKey } from "./_lib/http.js"
import {
  allowedRedirect, clientIdFor, exchange, issueCode, originOf, random, resourceUrl, SCOPE, sha, validAuthParams, type AuthParams,
} from "./_lib/oauth.js"

const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra } })
const oauthError = (error: string, status = 400) => json({ error }, status)

async function formOrJson(request: Request): Promise<Record<string, string>> {
  const text = await request.text()
  if (text.length > 20000) return {}
  if ((request.headers.get("content-type") ?? "").includes("json")) {
    try { return JSON.parse(text) as Record<string, string> } catch { return {} }
  }
  return Object.fromEntries(new URLSearchParams(text))
}

const esc = (s: string) => s.replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]!)

function page(p: AuthParams, nonce: string, scriptNonce: string, error = ""): string {
  const client = new URL(p.redirect_uri).hostname
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Подключить Claude к Lernzimmer</title>
<style>
body{margin:0;font:17px/1.5 "Nunito",ui-rounded,system-ui,sans-serif;background:#FFF1F4;color:#5A3D4B}
main{max-width:26rem;margin:8vh auto;padding:0 16px}
form{background:#fff;border-radius:22px;padding:20px;box-shadow:0 4px 18px rgba(200,120,150,.18)}
h1{font-size:1.3rem;margin:0 0 8px}.muted{color:#9A7D8B;font-size:.9rem}.err{color:#D9566A;font-weight:700}
input{box-sizing:border-box;width:100%;padding:11px 13px;border:2px solid #F6D9E3;border-radius:14px;font:inherit;margin:6px 0}
button{width:100%;padding:12px;border:0;border-radius:16px;font:inherit;font-weight:800;margin-top:8px;cursor:pointer}
.yes{background:#FF8FB1;color:#fff}.no{background:#FFE9F0;color:#5A3D4B}
</style></head><body><main><form id="f" method="post" action="/oauth/authorize">
<h1>🐰 Подключить ${esc(client)} к Lernzimmer?</h1>
<p>Claude сможет смотреть главы, публиковать новые (если ты владелица приложения) и видеть твои выборы в историях. Прогресс в словах и тренажёрах остаётся у тебя.</p>
<p id="who" class="muted"></p>
${error ? `<p class="err">${esc(error)}</p>` : ""}
<div id="manual"><input name="manualkey" placeholder="Ссылка или ключ из ⚙️ → Облако" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
<input type="hidden" name="key" value="">
<input type="hidden" name="request" value="${esc(JSON.stringify(p))}">
<input type="hidden" name="nonce" value="${nonce}">
<button class="yes" name="choice" value="allow">Разрешить</button>
<button class="no" name="choice" value="deny" formnovalidate>Отмена</button>
<p class="muted">Разрешай, только если сама начала подключение в Claude.</p>
</form></main>
<script nonce="${scriptNonce}">
(function(){
  var f = document.getElementById("f"), who = document.getElementById("who"), key = null, user = null;
  try { key = JSON.parse(localStorage.getItem("lz.sync.key") || "null"); user = JSON.parse(localStorage.getItem("lz.sync.user") || "null"); } catch (e) {}
  if (key) {
    f.key.value = key;
    who.textContent = user && user.name ? "Ты — " + user.name + " (ключ этого устройства)." : "Нашёлся облачный ключ этого устройства.";
    document.getElementById("manual").hidden = true;
  } else {
    who.textContent = "На этом устройстве Lernzimmer не подключён к облаку. Вставь ссылку из ⚙️ → «Облако» → «Подключить другое устройство».";
  }
  f.addEventListener("submit", function(){ var v = (f.manualkey.value || "").trim(); if (v) f.key.value = v.replace(/^.*#key=/, ""); });
})();
</script></body></html>`
}

function htmlResponse(html: string, scriptNonce: string, redirectOrigin: string, cookie?: string): Response {
  const headers: Record<string, string> = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Referrer-Policy": "same-origin",
    "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${scriptNonce}'; form-action 'self' ${redirectOrigin}; frame-ancestors 'none'; base-uri 'none'`,
  }
  if (cookie) headers["Set-Cookie"] = cookie
  return new Response(html, { status: 200, headers })
}

const cookieName = "__Host-lz-auth"
const readCookie = (request: Request) =>
  (request.headers.get("cookie") ?? "").split(/;\s*/).find(c => c.startsWith(cookieName + "="))?.slice(cookieName.length + 1) ?? ""

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const op = url.searchParams.get("op") ?? ""
    const origin = originOf(request)
    const cors = { "Access-Control-Allow-Origin": "*" }
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET, POST" } })

    if (op === "resource") {
      return json({ resource: resourceUrl(origin), authorization_servers: [origin], scopes_supported: [SCOPE], bearer_methods_supported: ["header"], resource_name: "Lernzimmer" }, 200, cors)
    }
    if (op === "issuer") {
      return json({
        issuer: origin,
        authorization_endpoint: origin + "/oauth/authorize",
        token_endpoint: origin + "/oauth/token",
        registration_endpoint: origin + "/oauth/register",
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        token_endpoint_auth_methods_supported: ["none"],
        code_challenge_methods_supported: ["S256"],
        scopes_supported: [SCOPE],
      }, 200, cors)
    }
    if (op === "register" && request.method === "POST") {
      const body = await formOrJson(request) as unknown as { redirect_uris?: unknown }
      const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris : []
      const uri = uris.find(allowedRedirect)
      if (!uri) return oauthError("invalid_redirect_uri")
      return json({
        client_id: clientIdFor(uri), client_id_issued_at: Math.floor(Date.now() / 1000), redirect_uris: [uri],
        token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], scope: SCOPE,
      }, 201, cors)
    }
    if (op === "authorize") {
      if (request.method === "GET") {
        const p = Object.fromEntries(url.searchParams.entries())
        delete p.op
        if (!validAuthParams(p, origin)) return oauthError("invalid_request")
        const nonce = random(), scriptNonce = random()
        const cookie = `${cookieName}=${sha(nonce + JSON.stringify(p))}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900`
        return htmlResponse(page(p, nonce, scriptNonce), scriptNonce, new URL(p.redirect_uri).origin, cookie)
      }
      if (request.method !== "POST") return oauthError("invalid_request", 405)
      const data = await formOrJson(request)
      const o = request.headers.get("origin")
      if ((o && o !== origin) || !data.request || !data.nonce || readCookie(request) !== sha(data.nonce + data.request)) return oauthError("invalid_request", 403)
      let p: Record<string, unknown>
      try { p = JSON.parse(data.request) as Record<string, unknown> } catch { return oauthError("invalid_request") }
      if (!validAuthParams(p, origin)) return oauthError("invalid_request")
      const redirect = new URL(p.redirect_uri)
      redirect.searchParams.set("state", p.state)
      redirect.searchParams.set("iss", origin)
      if (data.choice !== "allow") {
        redirect.searchParams.set("error", "access_denied")
      } else {
        const key = String(data.key ?? "").trim()
        const rows = /^lz-[A-Za-z0-9_-]{20,64}$/.test(key) ? await db()("SELECT id FROM lz_users WHERE key_hash = $1", [hashKey(key)]) : []
        if (!rows[0]) {
          const scriptNonce = random()
          return htmlResponse(page(p, data.nonce, scriptNonce, "Ключ не подошёл. Проверь ссылку из ⚙️ → «Облако»."), scriptNonce, redirect.origin)
        }
        redirect.searchParams.set("code", await issueCode(db(), p, String(rows[0].id)))
      }
      return new Response(null, { status: 303, headers: { Location: redirect.href, "Cache-Control": "no-store", "Set-Cookie": `${cookieName}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0` } })
    }
    if (op === "token" && request.method === "POST") {
      const p = await formOrJson(request)
      if (!Object.values(p).every(v => typeof v === "string") || (p.resource && p.resource !== resourceUrl(origin))) return oauthError("invalid_request")
      if (p.grant_type === "authorization_code") {
        if (!allowedRedirect(p.redirect_uri) || p.client_id !== clientIdFor(p.redirect_uri) || !/^[A-Za-z0-9._~-]{43,128}$/.test(p.code_verifier ?? "")) return oauthError("invalid_grant")
      } else if (p.grant_type !== "refresh_token") return oauthError("unsupported_grant_type")
      const tokens = await exchange(db(), p)
      return tokens ? json(tokens, 200, cors) : oauthError("invalid_grant")
    }
    return oauthError("invalid_request", 404)
  },
}
