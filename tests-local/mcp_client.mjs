// Проверка коннектора: node tests-local/mcp_client.mjs <access_token> <сценарий>
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js"
const [token, scenario = "owner"] = process.argv.slice(2)
const transport = new StreamableHTTPClientTransport(new URL("http://localhost:4174/api/mcp"), { requestInit: { headers: { Authorization: `Bearer ${token}` } } })
const client = new Client({ name: "test", version: "1" })
await client.connect(transport)
const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args })
  return { err: !!r.isError, text: r.content.map(c => c.text).join("") }
}
const out = {}
out.tools = (await client.listTools()).tools.map(t => t.name)
const list = await call("list_texts")
out.list_count = JSON.parse(list.text).length
const g = await call("get_text", { id: "schnee01", max_lines: 5 })
out.get_head = g.text.split("\n").slice(0, 4).join(" | ")
const chapter = `@ Eingeschneit | Folge 90: Probe
# Szene 1
Ich öffne die Tür.
= Я открываю дверь.

Der Zwergpudel schläft auf dem Sofa.
= Карликовый пудель спит на диване.
+ schläft auf = спит на
?! Was mache ich?
?= Что я делаю?
-> a | Ich gehe. | Я ухожу.
-> b | Ich bleibe. | Я остаюсь.
`
const c1 = await call("check_text", { text: chapter })
out.check_without_gloss = JSON.parse(c1.text)
const c2 = await call("check_text", { text: chapter, gloss: "der Zwergpudel: Zwergpudel = карликовый пудель\nöffnen: öffne = открывать" })
out.check_with_gloss = JSON.parse(c2.text)
out.bad_format = await call("check_text", { text: "@ X | Y\n# S\nSatz ohne Übersetzung.\n" })
if (scenario === "owner") {
  out.publish_missing = await call("publish_text", { id: "schnee90", num: 90, revision: 0, text: chapter })
  out.publish = await call("publish_text", { id: "schnee90", num: 90, revision: 0, text: chapter, gloss: "der Zwergpudel: Zwergpudel = карликовый пудель\nöffnen: öffne = открывать" })
  out.publish_conflict = await call("publish_text", { id: "schnee90", num: 90, revision: 0, text: chapter })
  out.edit_git = await call("publish_text", { id: "schnee01", num: 1, revision: 1, text: chapter })
  out.edit = await call("publish_text", { id: "schnee90", num: 90, revision: 1, text: chapter.replace("Probe", "Probe 2") })
  out.read_back = (await call("get_text", { id: "schnee90", max_lines: 2 })).text
  out.gloss_part = (await call("get_text", { id: "schnee90", part: "gloss" })).text
} else {
  out.publish_nonowner = await call("publish_text", { id: "schnee91", num: 91, revision: 0, text: chapter, gloss: "der Zwergpudel: Zwergpudel = карликовый пудель\nöffnen: öffne = открывать" })
}
out.choices = JSON.parse((await call("get_story_choices", { id: "schnee01" })).text)
console.log(JSON.stringify(out, null, 1))
await client.close()
