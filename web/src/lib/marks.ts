/* Подсветка слова или предложения в читалке, пока открыта шторка. */
export function clearMarks(): void {
  document.querySelectorAll("#reader .on, #reader .son").forEach(x => x.classList.remove("on", "son"))
}
export function markWord(el: HTMLElement): void {
  clearMarks()
  el.classList.add("on")
}
export function markSentence(i: number): HTMLElement | null {
  clearMarks()
  const el = document.querySelector<HTMLElement>(`#reader .s[data-i="${i}"]`)
  el?.classList.add("son")
  return el
}
