/* Строчка-код выборов в интерактивной истории — как в приложении: «Eingeschneit 1 → C · abab»
   (буква после стрелки — сюжетный выбор, дальше мелкие по порядку, ? — не выбрано). */

export interface StoryChoice { id: string; q: string; final: boolean; opts: { k: string; de: string; ru: string }[] }
export type Chosen = Record<string, string>

export function storyCode(series: unknown, num: unknown, choices: StoryChoice[], mine: Chosen): { code: string; finished: boolean } {
  const fin = choices.find(c => c.final)
  const small = choices.filter(c => !c.final).map(c => mine[c.id] ?? "?").join("")
  const finished = !!(fin && mine[fin.id])
  return { code: `${series} ${num} → ${finished ? mine[fin!.id]!.toUpperCase() : "?"}${small ? " · " + small : ""}`, finished }
}
