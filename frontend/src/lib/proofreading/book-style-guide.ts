export interface BookStyleGuide {
  virastarEnabled: boolean
  compoundsEnabled: boolean
  protectedTerms: string[]
  revision: string
}

const wordCharacter = /[\p{L}\p{M}\p{N}\u200c]/u

/** Exact, case-sensitive whole-term matches. Offsets are UTF-16 editor offsets. */
export function protectedTermRanges(text: string, terms: readonly string[]): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = []
  for (const term of terms) {
    if (!term) continue
    let from = 0
    while (from < text.length) {
      const start = text.indexOf(term, from)
      if (start < 0) break
      const end = start + term.length
      const previous = Array.from(text.slice(Math.max(0, start - 2), start)).at(-1) ?? ''
      const next = Array.from(text.slice(end, end + 2))[0] ?? ''
      if ((!previous || !wordCharacter.test(previous)) && (!next || !wordCharacter.test(next))) ranges.push({ start, end })
      from = start + 1
    }
  }
  return ranges
}
