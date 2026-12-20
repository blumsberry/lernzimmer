/*
 * OAuth 2.1 для коннектора Claude (MCP): динамическая регистрация клиента, код с PKCE (S256), токены доступа и обновления.
 * Клиенты не хранятся: client_id выводится из адреса возврата, а разрешены только адреса возврата Claude.
 * Согласие даёт человек на странице приложения (тот же сайт, ключ берётся из памяти браузера).
 */
import { createHash, randomBytes } from "node:crypto"
import type { Query } from "./db.js"

export const SCOPE = "lernzimmer"
const CALLBACKS = ["https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback"]

export const originOf = (request: Request): string => {
  const u = new URL(request.url)
  const host = request.headers.get("x-forwarded-host") ?? u.host
  const proto = request.headers.get("x-forwarded-proto") ?? u.protocol.replace(":", "")
  return `${proto}://${host}`
}
export const resourceUrl = (origin: string) => origin + "/api/mcp"
export const metadataUrl = (origin: string) => origin + "/.well-known/oauth-protected-resource/api/mcp"
export const challenge = (origin: string) => `Bearer resource_metadata="${metadataUrl(origin)}", scope="${SCOPE}"`

export const random = (): string => randomBytes(32).toString("base64url")
export const sha = (v: string): string => createHash("sha256").update(v).digest("base64url")

export function allowedRedirect(uri: unknown): uri is string {
  if (typeof uri !== "string") return false
  if (CALLBACKS.includes(uri)) return true
  return process.env.LZ_LOCAL_ADMIN === "1" && /^http:\/\/(localhost|127\.0\.0\.1):\d+\/[\w/.-]*$/.test(uri)
}
export const clientIdFor = (redirectUri: string): string => "lzc_" + sha(redirectUri).slice(0, 32)

export interface AuthParams {
  response_type: string; client_id: string; redirect_uri: string; code_challenge: string
  code_challenge_method: string; state: string; scope?: string; resource?: string
}

export function validAuthParams(p: Record<string, unknown>, origin: string): p is AuthParams & Record<string, unknown> {
  return Object.values(p).every(v => typeof v === "string") &&
    p.response_type === "code" && allowedRedirect(p.redirect_uri) && p.client_id === clientIdFor(p.redirect_uri as string) &&
    p.code_challenge_method === "S256" && /^[A-Za-z0-9_-]{43}$/.test(String(p.code_challenge ?? "")) &&
    typeof p.state === "string" && p.state.length > 0 && p.state.length <= 2048 &&
    (p.resource === undefined || p.resource === resourceUrl(origin)) &&
    (p.scope === undefined || String(p.scope).split(" ").every(s => s === SCOPE || s === "offline_access" || s === ""))
}

export async function issueCode(q: Query, p: AuthParams, userId: string): Promise<string> {
  const code = random()
  await q("DELETE FROM lz_oauth WHERE expires <= now()")
  await q(`INSERT INTO lz_oauth (digest, kind, client, user_id, redirect_uri, challenge, expires)
           VALUES ($1, 'code', $2, $3, $4, $5, now() + interval '5 minutes')`, [sha(code), p.client_id, userId, p.redirect_uri, p.code_challenge])
  return code
}

export interface TokenResponse { access_token: string; token_type: "Bearer"; expires_in: number; refresh_token: string; scope: string }

/** Обмен кода (с проверкой PKCE) или токена обновления на новую пару токенов. Старый код/токен сгорает. */
export async function exchange(q: Query, p: Record<string, string>): Promise<TokenResponse | null> {
  const refresh = p.grant_type === "refresh_token"
  const secret = refresh ? p.refresh_token : p.code
  if (!secret || !p.client_id) return null
  const rows = await q(`DELETE FROM lz_oauth WHERE digest = $1 AND kind = $2 AND client = $3 AND expires > now() RETURNING user_id, redirect_uri, challenge`,
    [sha(secret), refresh ? "refresh" : "code", p.client_id])
  const r = rows[0]
  if (!r) return null
  if (!refresh && (r.redirect_uri !== p.redirect_uri || !p.code_verifier || sha(p.code_verifier) !== r.challenge)) return null
  const access = random(), renew = random()
  await q(`INSERT INTO lz_oauth (digest, kind, client, user_id, expires) VALUES
           ($1, 'access', $3, $4, now() + interval '1 hour'), ($2, 'refresh', $3, $4, now() + interval '60 days')`,
    [sha(access), sha(renew), p.client_id, r.user_id])
  return { access_token: access, token_type: "Bearer", expires_in: 3600, refresh_token: renew, scope: SCOPE }
}

export interface TokenUser { id: string; name: string; role: string }

export async function userForToken(q: Query, request: Request): Promise<TokenUser | null> {
  const m = /^Bearer\s+([A-Za-z0-9_-]{43})$/.exec(request.headers.get("authorization") ?? "")
  if (!m) return null
  const rows = await q(`SELECT u.id, u.name, u.role FROM lz_oauth o JOIN lz_users u ON u.id = o.user_id
                        WHERE o.digest = $1 AND o.kind = 'access' AND o.expires > now()`, [sha(m[1]!)])
  const r = rows[0]
  return r ? { id: String(r.id), name: String(r.name), role: String(r.role) } : null
}
